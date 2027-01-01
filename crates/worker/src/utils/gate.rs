use std::sync::atomic::{
    AtomicIsize,
    Ordering::{Acquire, Relaxed, Release},
};

pub struct AtomicGate {
    state: AtomicIsize,
}

#[cfg_attr(feature = "profiling", hotpath::measure_all)]
impl AtomicGate {
    pub fn new() -> Self {
        Self {
            state: AtomicIsize::new(0),
        }
    }

    pub fn enter(&self) -> Option<GateGuard<'_>> {
        let mut state = self.state.load(Relaxed);

        loop {
            if state == -1 {
                return None;
            }

            match self
                .state
                .compare_exchange(state, state + 1, Acquire, Relaxed)
            {
                Ok(_) => return Some(GateGuard { gate: self }),
                Err(r) => state = r, // loop again
            }
        }
    }

    pub fn exit(&self) -> isize {
        let mut state = self.state.load(Relaxed);

        loop {
            if state == 0 || state == -1 {
                return state;
            }

            match self
                .state
                .compare_exchange(state, state - 1, Release, Relaxed)
            {
                Ok(r) => return r,
                Err(r) => state = r, // loop again
            }
        }
    }

    pub fn try_unplug(&self) -> bool {
        match self.state.compare_exchange(0, -1, Acquire, Relaxed) {
            Ok(_) => true,
            Err(actual) => actual == -1,
        }
    }

    // pub fn try_plug(&self) -> bool {
    //     match self.state.compare_exchange(-1, 0, Release, Relaxed) {
    //         Ok(_) => true,
    //         Err(actual) => actual == 0,
    //     }
    // }
}

pub struct GateGuard<'a> {
    gate: &'a AtomicGate,
}

impl Drop for GateGuard<'_> {
    fn drop(&mut self) {
        self.gate.exit();
    }
}
