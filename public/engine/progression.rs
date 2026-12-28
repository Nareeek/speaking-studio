#![no_std]

use core::panic::PanicInfo;

#[panic_handler]
fn panic(_: &PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}

fn threshold(level: i32) -> i64 {
    let steps = i64::from(level - 1);
    100 * steps + 25 * steps * (steps - 1) / 2
}

/// The first level costs 100 XP. Each later level costs 25 XP more.
#[no_mangle]
pub extern "C" fn level_for_xp(xp: i32) -> i32 {
    let xp = i64::from(xp.max(0));
    let (mut lower, mut upper) = (1, 16_384);
    while upper - lower > 1 {
        let candidate = lower + (upper - lower) / 2;
        if threshold(candidate) <= xp {
            lower = candidate;
        } else {
            upper = candidate;
        }
    }
    lower
}

#[no_mangle]
pub extern "C" fn level_floor_xp(xp: i32) -> i32 {
    threshold(level_for_xp(xp)) as i32
}

#[no_mangle]
pub extern "C" fn next_level_xp(xp: i32) -> i32 {
    threshold(level_for_xp(xp) + 1).min(i64::from(i32::MAX)) as i32
}

/// Number of whole local calendar days until the next recall.
/// A zero-day interval means the card should return during the current session.
#[no_mangle]
pub extern "C" fn review_days(successful_reviews: i32, rating: i32) -> i32 {
    let index = successful_reviews.clamp(0, 6) as usize;
    let intervals = match rating {
        1 => [1, 1, 3, 7, 14, 30, 45],
        2 => [1, 3, 7, 14, 30, 60, 90],
        3 => [2, 5, 10, 21, 45, 90, 120],
        _ => return 0,
    };
    intervals[index]
}
