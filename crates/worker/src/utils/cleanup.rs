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

            let mut deadline = tokio::time::Instant::now() + grace;

            'spawn: loop {
                'grace: loop {
                    tokio::select! {
                        _ = tokio::time::sleep_until(deadline) => {
                            break 'grace;
                        }

                        event = worker.next_event() => {
                            match event {
                                Some(WorkerEvent::Active { .. }) => {
                                    deadline = tokio::time::Instant::now() + grace;
                                }
                                Some(WorkerEvent::Closed) | None => break 'spawn,
                                Some(_) => continue 'grace
                            }
                        }
                    }
                }

                let mut jobs = Self::get_jobs(queue).await?;

                if jobs == 0 {
                    let unplug = gate.try_unplug();
                    if !unplug {
                        continue 'spawn; // It means there's new coming job
                    } // From this point on, there will be no new entries

                    // But it may still exist jobs
                    jobs = Self::get_jobs(queue).await?;
                    if jobs != 0 {
                        gate.try_plug();
                        continue 'spawn;
                    }

                    worker.close(10_000).await?;
                    queue.close().await;

                    registry.remove(&name);
                    break 'spawn;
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
