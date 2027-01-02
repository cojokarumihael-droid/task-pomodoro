#![no_std]
use core::arch::wasm32;

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    wasm32::unreachable()
}

// Phase 0 is focus, 1 short rest, 2 long rest. All times in milliseconds.
#[no_mangle]
pub extern "C" fn duration(phase: u32, focus: u32, short: u32, long: u32) -> u32 {
    let minutes = match phase {
        1 => short,
        2 => long,
        _ => focus,
    };
    minutes.clamp(1, 180) * 60_000
}

#[no_mangle]
pub extern "C" fn remaining(total: u32, saved: u32, started: f64, now: f64) -> u32 {
    let elapsed = if started > 0.0 { (now - started) as u32 } else { 0 };
    saved.min(total).saturating_sub(elapsed)
}

#[no_mangle]
pub extern "C" fn next_phase(phase: u32, completed_before: u32, cycle: u32) -> u32 {
    match phase {
        0 if completed_before + 1 >= cycle.clamp(1, 16) => 2,
        0 => 1,
        _ => 0,
    }
}

#[no_mangle]
pub extern "C" fn seconds(ms: u32) -> u32 {
    ms.div_ceil(1000)
}

#[no_mangle]
pub extern "C" fn interval(minutes: u32, seconds: u32) -> u32 {
    (minutes.min(180) * 60 + seconds.min(59)).clamp(1, 10_800) * 1000
}
