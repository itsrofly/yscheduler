use crate::{WorkerContext, WorkerRegistry};
use anyhow::Result;
use bullmq::{Queue, worker::WorkerEvent};
use std::time::Duration;

pub struct CleanUp {}

#[cfg_attr(feature = "profiling", hotpath::measure_all)]
impl CleanUp {
    pub fn set_idle_cleanup(
        name: String,
        context: WorkerContext,
        registry: WorkerRegistry,
        grace: Duration,
    ) -> tokio::task::JoinHandle<Result<()>> {
        tokio::spawn(async move {
            let (queue, worker, gate) = context.as_ref();

            while let Some(event) = worker.next_event().await {
                match event {
                    WorkerEvent::Failed { .. }
                    | WorkerEvent::Completed { .. }
                    | WorkerEvent::Drained => {}
                    WorkerEvent::Closed => break,
                    _ => continue,
                }

                let mut jobs = Self::get_jobs(queue).await?;

                if jobs == 0 {
                    tokio::time::sleep(grace).await;

                    // We must check again after the grace period.
                    jobs = Self::get_jobs(queue).await?;
                    if jobs != 0 {
                        continue;
                    }

                    let unplug = gate.try_unplug();
                    if !unplug {
                        continue; // It means there's new coming job
                    } // From this point on, there will be no new entries

                    // But it may still exist jobs
                    jobs = Self::get_jobs(queue).await?;
                    if jobs != 0 {
                        gate.try_plug();
                        continue;
                    }

                    worker.close(30_000).await?;
                    queue.close().await;

                    registry.remove(&name);
                    break;
                }
            }

            Ok(())
        })
    }

    pub async fn get_jobs(queue: &Queue) -> Result<u64> {
        let counts = queue.get_job_counts().await?;
        Ok(counts.waiting + counts.delayed + counts.active)
    }
}
