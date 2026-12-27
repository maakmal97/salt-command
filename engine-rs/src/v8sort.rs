//! Array.prototype.sort as V8 runs it (third_party/v8/builtins/array-sort.tq: TimSort, a port of CPython's listsort), step for step.
//! For a comparator that orders its elements every stable sort gives one answer. For one that does not (a book whose dates mix text and
//! numbers) the elements are left where the V8 of Node 26 leaves them, which puts a list under eight in order by insertion alone; another
//! host's sort may leave them elsewhere. `cmp(a, b)` is the comparator's answer; only its sign is read, as V8 reads `order < 0`, and an
//! answer that is no number is 0.

const MIN_GALLOP_WINS: usize = 7;

struct State<'a, T: Copy> { a: Vec<T>, cmp: &'a dyn Fn(T, T) -> f64, min_gallop: usize, base: Vec<usize>, len: Vec<usize> }

fn min_run_length(mut n: usize) -> usize { let mut r = 0; while n >= 64 { r |= n & 1; n >>= 1; } n + r }

/// The sorted copy of `items`.
pub fn sort<T: Copy>(items: &[T], cmp: &dyn Fn(T, T) -> f64) -> Vec<T> {
    let told = |a: T, b: T| { let order = cmp(a, b); if order != order { 0.0 } else { order } };
    let mut s = State { a: items.to_vec(), cmp: &told, min_gallop: MIN_GALLOP_WINS, base: vec![], len: vec![] };
    let n = s.a.len();
    if n < 2 { return s.a; }
    if n < 8 { s.binary_insertion_sort(0, 1, n); return s.a; }
    let (mut low, mut remaining) = (0usize, n);
    let min_run = min_run_length(remaining);
    while remaining != 0 {
        let mut run = s.count_and_make_run(low, low + remaining);
        if run < min_run {
            let forced = min_run.min(remaining);
            s.binary_insertion_sort(low, low + run, low + forced);
            run = forced;
        }
        s.base.push(low); s.len.push(run);
        s.merge_collapse();
        low += run; remaining -= run;
    }
    s.merge_force_collapse();
    s.a
}

impl<'a, T: Copy> State<'a, T> {
    fn c(&self, x: T, y: T) -> f64 { (self.cmp)(x, y) }

    fn count_and_make_run(&mut self, low_arg: usize, high: usize) -> usize {
        let low = low_arg + 1;
        if low == high { return 1; }
        let mut run = 2;
        let (el, pre) = (self.a[low], self.a[low - 1]);
        let descending = self.c(el, pre) < 0.0;
        let mut previous = el;
        for idx in low + 1..high {
            let current = self.a[idx];
            let order = self.c(current, previous);
            if descending { if order >= 0.0 { break; } } else if order < 0.0 { break; }
            previous = current;
            run += 1;
        }
        if descending { self.a[low_arg..low_arg + run].reverse(); }
        run
    }

    fn binary_insertion_sort(&mut self, low: usize, start_arg: usize, high: usize) {
        let mut start = if low == start_arg { start_arg + 1 } else { start_arg };
        while start < high {
            let (mut left, mut right) = (low, start);
            let pivot = self.a[start];
            while left < right {
                let mid = left + ((right - left) >> 1);
                if self.c(pivot, self.a[mid]) < 0.0 { right = mid; } else { left = mid + 1; }
            }
            let mut p = start;
            while p > left { self.a[p] = self.a[p - 1]; p -= 1; }
            self.a[left] = pivot;
            start += 1;
        }
    }

    fn invariant(&self, n: usize) -> bool { if n < 2 { return true; } self.len[n - 2] > self.len[n - 1] + self.len[n] }

    fn merge_collapse(&mut self) {
        while self.len.len() > 1 {
            let mut n = self.len.len() - 2;
            if !self.invariant(n + 1) || !self.invariant(n) {
                if self.len[n - 1] < self.len[n + 1] { n -= 1; }
                self.merge_at(n);
            } else if self.len[n] <= self.len[n + 1] {
                self.merge_at(n);
            } else { break; }
        }
    }

    fn merge_force_collapse(&mut self) {
        while self.len.len() > 1 {
            let mut n = self.len.len() - 2;
            if n > 0 && self.len[n - 1] < self.len[n + 1] { n -= 1; }
            self.merge_at(n);
        }
    }

    fn merge_at(&mut self, i: usize) {
        let (mut base_a, mut len_a, base_b, mut len_b) = (self.base[i], self.len[i], self.base[i + 1], self.len[i + 1]);
        self.len[i] = len_a + len_b;
        if i + 3 == self.len.len() { self.base[i + 1] = self.base[i + 2]; self.len[i + 1] = self.len[i + 2]; }
        self.base.pop(); self.len.pop();
        let key_right = self.a[base_b];
        let k = gallop_right(self.cmp, &self.a, key_right, base_a, len_a, 0);
        base_a += k; len_a -= k;
        if len_a == 0 { return; }
        let key_left = self.a[base_a + len_a - 1];
        len_b = gallop_left(self.cmp, &self.a, key_left, base_b, len_b, len_b - 1);
        if len_b == 0 { return; }
        if len_a <= len_b { self.merge_low(base_a, len_a, base_b, len_b); } else { self.merge_high(base_a, len_a, base_b, len_b); }
    }

    fn merge_low(&mut self, base_a: usize, mut len_a: usize, base_b: usize, mut len_b: usize) {
        let temp: Vec<T> = self.a[base_a..base_a + len_a].to_vec();
        let (mut dest, mut ct, mut cb) = (base_a, 0usize, base_b);
        self.a[dest] = self.a[cb]; dest += 1; cb += 1;
        enum End { Succeed, CopyB }
        let end = 'outer: {
            len_b -= 1;
            if len_b == 0 { break 'outer End::Succeed; }
            if len_a == 1 { break 'outer End::CopyB; }
            let mut min_gallop = self.min_gallop;
            loop {
                let (mut wins_a, mut wins_b) = (0usize, 0usize);
                loop {
                    if self.c(self.a[cb], temp[ct]) < 0.0 {
                        self.a[dest] = self.a[cb]; dest += 1; cb += 1; wins_b += 1; len_b -= 1; wins_a = 0;
                        if len_b == 0 { break 'outer End::Succeed; }
                        if wins_b >= min_gallop { break; }
                    } else {
                        self.a[dest] = temp[ct]; dest += 1; ct += 1; wins_a += 1; len_a -= 1; wins_b = 0;
                        if len_a == 1 { break 'outer End::CopyB; }
                        if wins_a >= min_gallop { break; }
                    }
                }
                min_gallop += 1;
                let mut first = true;
                while wins_a >= MIN_GALLOP_WINS || wins_b >= MIN_GALLOP_WINS || first {
                    first = false;
                    min_gallop = min_gallop.saturating_sub(1).max(1);
                    self.min_gallop = min_gallop;
                    wins_a = gallop_right(self.cmp, &temp, self.a[cb], ct, len_a, 0);
                    if wins_a > 0 {
                        self.a[dest..dest + wins_a].copy_from_slice(&temp[ct..ct + wins_a]);
                        dest += wins_a; ct += wins_a; len_a -= wins_a;
                        if len_a == 1 { break 'outer End::CopyB; }
                        if len_a == 0 { break 'outer End::Succeed; }
                    }
                    self.a[dest] = self.a[cb]; dest += 1; cb += 1;
                    len_b -= 1;
                    if len_b == 0 { break 'outer End::Succeed; }
                    let key = temp[ct];
                    wins_b = gallop_left(self.cmp, &self.a, key, cb, len_b, 0);
                    if wins_b > 0 {
                        self.a.copy_within(cb..cb + wins_b, dest);
                        dest += wins_b; cb += wins_b; len_b -= wins_b;
                        if len_b == 0 { break 'outer End::Succeed; }
                    }
                    self.a[dest] = temp[ct]; dest += 1; ct += 1;
                    len_a -= 1;
                    if len_a == 1 { break 'outer End::CopyB; }
                }
                min_gallop += 1;
                self.min_gallop = min_gallop;
            }
        };
        match end {
            End::Succeed => { if len_a > 0 { self.a[dest..dest + len_a].copy_from_slice(&temp[ct..ct + len_a]); } }
            End::CopyB => { self.a.copy_within(cb..cb + len_b, dest); self.a[dest + len_b] = temp[ct]; }
        }
    }

    fn merge_high(&mut self, base_a: usize, mut len_a: usize, base_b: usize, mut len_b: usize) {
        let temp: Vec<T> = self.a[base_b..base_b + len_b].to_vec();
        /* signed cursors: V8's can step one below the start */
        let (mut dest, mut ct, mut ca) = ((base_b + len_b - 1) as isize, len_b as isize - 1, (base_a + len_a - 1) as isize);
        self.a[dest as usize] = self.a[ca as usize]; dest -= 1; ca -= 1;
        enum End { Succeed, CopyA }
        let end = 'outer: {
            len_a -= 1;
            if len_a == 0 { break 'outer End::Succeed; }
            if len_b == 1 { break 'outer End::CopyA; }
            let mut min_gallop = self.min_gallop;
            loop {
                let (mut wins_a, mut wins_b) = (0usize, 0usize);
                loop {
                    if self.c(temp[ct as usize], self.a[ca as usize]) < 0.0 {
                        self.a[dest as usize] = self.a[ca as usize]; dest -= 1; ca -= 1; wins_a += 1; len_a -= 1; wins_b = 0;
                        if len_a == 0 { break 'outer End::Succeed; }
                        if wins_a >= min_gallop { break; }
                    } else {
                        self.a[dest as usize] = temp[ct as usize]; dest -= 1; ct -= 1; wins_b += 1; len_b -= 1; wins_a = 0;
                        if len_b == 1 { break 'outer End::CopyA; }
                        if wins_b >= min_gallop { break; }
                    }
                }
                min_gallop += 1;
                let mut first = true;
                while wins_a >= MIN_GALLOP_WINS || wins_b >= MIN_GALLOP_WINS || first {
                    first = false;
                    min_gallop = min_gallop.saturating_sub(1).max(1);
                    self.min_gallop = min_gallop;
                    let k = gallop_right(self.cmp, &self.a, temp[ct as usize], base_a, len_a, len_a - 1);
                    wins_a = len_a - k;
                    if wins_a > 0 {
                        dest -= wins_a as isize; ca -= wins_a as isize;
                        self.a.copy_within((ca + 1) as usize..(ca + 1) as usize + wins_a, (dest + 1) as usize);
                        len_a -= wins_a;
                        if len_a == 0 { break 'outer End::Succeed; }
                    }
                    self.a[dest as usize] = temp[ct as usize]; dest -= 1; ct -= 1;
                    len_b -= 1;
                    if len_b == 1 { break 'outer End::CopyA; }
                    let key = self.a[ca as usize];
                    let k = gallop_left(self.cmp, &temp, key, 0, len_b, len_b - 1);
                    wins_b = len_b - k;
                    if wins_b > 0 {
                        dest -= wins_b as isize; ct -= wins_b as isize;
                        self.a[(dest + 1) as usize..(dest + 1) as usize + wins_b].copy_from_slice(&temp[(ct + 1) as usize..(ct + 1) as usize + wins_b]);
                        len_b -= wins_b;
                        if len_b == 1 { break 'outer End::CopyA; }
                        if len_b == 0 { break 'outer End::Succeed; }
                    }
                    self.a[dest as usize] = self.a[ca as usize]; dest -= 1; ca -= 1;
                    len_a -= 1;
                    if len_a == 0 { break 'outer End::Succeed; }
                }
                min_gallop += 1;
                self.min_gallop = min_gallop;
            }
        };
        match end {
            End::Succeed => { if len_b > 0 { let at = (dest - (len_b as isize - 1)) as usize; self.a[at..at + len_b].copy_from_slice(&temp[..len_b]); } }
            End::CopyA => {
                dest -= len_a as isize; ca -= len_a as isize;
                self.a.copy_within((ca + 1) as usize..(ca + 1) as usize + len_a, (dest + 1) as usize);
                self.a[dest as usize] = temp[ct as usize];
            }
        }
    }
}

/* the two gallops read from `arr` (the work array or the temp copy) at `base`, comparing with the state's comparator */
fn gallop_left<T: Copy>(cmp: &dyn Fn(T, T) -> f64, arr: &[T], key: T, base: usize, length: usize, hint: usize) -> usize {
    let (mut last, mut off): (isize, isize) = (0, 1);
    let h = hint as isize;
    if cmp(arr[base + hint], key) < 0.0 {
        let max = (length - hint) as isize;
        while off < max {
            if cmp(arr[(base as isize + h + off) as usize], key) >= 0.0 { break; }
            last = off; off = (off << 1) + 1;
            if off <= 0 { off = max; }
        }
        if off > max { off = max; }
        last += h; off += h;
    } else {
        let max = h + 1;
        while off < max {
            if cmp(arr[(base as isize + h - off) as usize], key) < 0.0 { break; }
            last = off; off = (off << 1) + 1;
            if off <= 0 { off = max; }
        }
        if off > max { off = max; }
        let tmp = last; last = h - off; off = h - tmp;
    }
    last += 1;
    while last < off {
        let m = last + ((off - last) >> 1);
        if cmp(arr[(base as isize + m) as usize], key) < 0.0 { last = m + 1; } else { off = m; }
    }
    off as usize
}
fn gallop_right<T: Copy>(cmp: &dyn Fn(T, T) -> f64, arr: &[T], key: T, base: usize, length: usize, hint: usize) -> usize {
    let (mut last, mut off): (isize, isize) = (0, 1);
    let h = hint as isize;
    if cmp(key, arr[base + hint]) < 0.0 {
        let max = h + 1;
        while off < max {
            if cmp(key, arr[(base as isize + h - off) as usize]) >= 0.0 { break; }
            last = off; off = (off << 1) + 1;
            if off <= 0 { off = max; }
        }
        if off > max { off = max; }
        let tmp = last; last = h - off; off = h - tmp;
    } else {
        let max = (length - hint) as isize;
        while off < max {
            if cmp(key, arr[(base as isize + h + off) as usize]) < 0.0 { break; }
            last = off; off = (off << 1) + 1;
            if off <= 0 { off = max; }
        }
        if off > max { off = max; }
        last += h; off += h;
    }
    last += 1;
    while last < off {
        let m = last + ((off - last) >> 1);
        if cmp(key, arr[(base as isize + m) as usize]) < 0.0 { off = m; } else { last = m + 1; }
    }
    off as usize
}
