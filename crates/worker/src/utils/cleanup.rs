use crate::{WorkerContext, WorkerRegistry};
use bullmq::worker::WorkerEvent;

#[cfg_attr(feature = "profiling", hotpath::measure)]
pub fn create_idle_cleanup(
    name: String,
    context: WorkerContext,
    registry: WorkerRegistry,
) -> tokio::task::JoinHandle<anyhow::Result<()>> {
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

            let unplug = gate.try_unplug();
            if !unplug {
                continue;
            }

            let counts = queue.get_job_counts().await?;
            if counts.waiting == 0 && counts.delayed == 0 && counts.active == 0 {
                worker.close(30_000).await?;
                queue.close().await;

                registry.remove(&name);
                break;
            }
        }

        Ok(())
    })
}
