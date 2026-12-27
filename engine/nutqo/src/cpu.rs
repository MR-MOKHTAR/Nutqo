//! Picks the CPU cores the engine runs on, as tinyasr.h recommends for phones.

/// Pins the calling thread to the fastest cores and returns how many threads to use there.
/// Threads started from this one inherit the pinning.
#[cfg(any(target_os = "linux", target_os = "android"))]
pub fn pin_to_big_cores() -> usize {
    let caps: Vec<u64> = (0..64)
        .map_while(|n| std::fs::read_to_string(format!("/sys/devices/system/cpu/cpu{n}/cpu_capacity")).ok())
        .map(|s| s.trim().parse().unwrap_or(0))
        .collect();
    let max = caps.iter().copied().max().unwrap_or(0);
    let big: Vec<usize> = (0..caps.len()).filter(|&i| max > 0 && caps[i] * 10 >= max * 9).collect();
    if big.is_empty() {
        return 1;
    }
    // SAFETY: `set` is a plain bit set that lives across the calls, and every index is below 64.
    unsafe {
        let mut set: libc::cpu_set_t = std::mem::zeroed();
        for &i in &big {
            libc::CPU_SET(i, &mut set);
        }
        // Not being allowed to pin only costs speed.
        libc::sched_setaffinity(0, size_of::<libc::cpu_set_t>(), &set);
    }
    big.len().min(4)
}

#[cfg(not(any(target_os = "linux", target_os = "android")))]
pub fn pin_to_big_cores() -> usize {
    1
}

/// True on phones whose fastest core is slow: live recognition then does less repeated work.
pub fn is_slow() -> bool {
    let max_khz = (0..64)
        .filter_map(|n| std::fs::read_to_string(format!("/sys/devices/system/cpu/cpu{n}/cpufreq/cpuinfo_max_freq")).ok())
        .filter_map(|s| s.trim().parse::<u64>().ok())
        .max();
    max_khz.is_some_and(|k| k < 2_300_000)
}
