#![no_std]
#![allow(non_snake_case)]
use core::ffi::c_void;
use core::ptr::{addr_of_mut, read_volatile};

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { loop {} }

extern "system" {
    fn SystemFunction036(buf: *mut c_void, len: u32) -> u8;
    fn AcquireSRWLockExclusive(l: *mut usize);
    fn ReleaseSRWLockExclusive(l: *mut usize);
    fn SleepConditionVariableSRW(cv: *mut usize, l: *mut usize, ms: u32, flags: u32) -> i32;
    fn WakeAllConditionVariable(cv: *mut usize);
    fn GetTickCount64() -> u64;
    fn SetLastError(e: u32);
}

static mut LOCK: usize = 0;
static mut CV: usize = 0;

#[no_mangle]
pub extern "system" fn DllMain(_h: *mut c_void, _reason: u32, _r: *mut c_void) -> i32 { 1 }

// bcryptprimitives!ProcessPrng (Windows 10) -> RtlGenRandom (Windows XP and later)
#[no_mangle]
pub unsafe extern "system" fn ProcessPrng(buf: *mut c_void, len: usize) -> i32 {
    let mut p = buf as *mut u8;
    let mut left = len;
    while left > 0 {
        let n = if left > 0x10000000 { 0x10000000 } else { left };
        SystemFunction036(p as *mut c_void, n as u32);
        p = p.add(n);
        left -= n;
    }
    1
}

unsafe fn same(a: *const u8, b: *const u8, size: usize) -> bool {
    let mut i = 0;
    while i < size {
        if read_volatile(a.add(i)) != read_volatile(b.add(i)) { return false; }
        i += 1;
    }
    true
}

// api-ms-win-core-synch-l1-2-0!WaitOnAddress (Windows 8) built from SRW lock + condition variable
#[no_mangle]
pub unsafe extern "system" fn WaitOnAddress(addr: *const c_void, cmp: *const c_void, size: usize, ms: u32) -> i32 {
    let start = GetTickCount64();
    let lock = addr_of_mut!(LOCK);
    let cv = addr_of_mut!(CV);
    AcquireSRWLockExclusive(lock);
    loop {
        if !same(addr as *const u8, cmp as *const u8, size) {
            ReleaseSRWLockExclusive(lock);
            return 1;
        }
        let wait: u32 = if ms == 0xFFFFFFFF {
            0xFFFFFFFF
        } else {
            let el = GetTickCount64() - start;
            if el >= ms as u64 {
                ReleaseSRWLockExclusive(lock);
                SetLastError(1460); // ERROR_TIMEOUT
                return 0;
            }
            (ms as u64 - el) as u32
        };
        // wakes on WakeByAddress*, on timeout, or spuriously; the value is re-checked each pass
        SleepConditionVariableSRW(cv, lock, wait, 0);
    }
}

#[no_mangle]
pub unsafe extern "system" fn WakeByAddressAll(_addr: *const c_void) {
    let lock = addr_of_mut!(LOCK);
    AcquireSRWLockExclusive(lock);
    ReleaseSRWLockExclusive(lock);
    WakeAllConditionVariable(addr_of_mut!(CV));
}

#[no_mangle]
pub unsafe extern "system" fn WakeByAddressSingle(addr: *const c_void) {
    WakeByAddressAll(addr);
}
