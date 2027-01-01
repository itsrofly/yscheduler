#[cfg(feature = "profiling")]
#[macro_export]
macro_rules! profile_block {
    ($name:literal, $block:block) => {
        hotpath::measure_block!($name, $block)
    };
}

#[cfg(not(feature = "profiling"))]
#[macro_export]
macro_rules! profile_block {
    ($name:literal, $block:block) => {
        $block
    };
}
