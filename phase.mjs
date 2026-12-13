// All sample offsets and video indices are zero-based. Units are per channel.
export function schedule(input) {
  const { mode, epoch, numerator, denominator, hz, start, count } = input;
  if (mode !== 'cfr' || epoch !== 'shared-zero')
    throw new Error('Need constant frame rate and a shared zero epoch');
  if (![numerator, denominator, hz, start, count].every(Number.isSafeInteger) ||
      Math.min(numerator, denominator, hz, count) < 1 || start < 0 || count > 100000)
    throw new RangeError('Require safe integers, positive rates, start >= 0 and count in 1..100000');
  const [n,d,h,s] = [numerator,denominator,hz,start].map(BigInt);
  if (h*d < n) throw new RangeError('Need at least one sample per frame');
  function boundary(k) {
    return (2n*k*h*d+n)/(2n*n);
  }
  const anchor = boundary(s);
  const cuts = Array.from({length:count+1}, (_,i) => {
    const x = boundary(s+BigInt(i))-anchor;
    if (x > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('Local offset exceeds safe range');
    return Number(x);
  });
  return { sourceOffset: String(anchor), cuts };
}

// Pass the monotone cuts returned by schedule. null denotes outside the clip.
export function owner(cuts, x) {
  if (!Number.isSafeInteger(x) || x < 0 || x >= cuts.at(-1)) return null;
  let low=0, high=cuts.length-1;
  while (low+1 < high) {
    const mid=Math.floor((low+high)/2);
    if (cuts[mid] <= x) low=mid;
    else high=mid;
  }
  return low;
}

export function audit(input, proposed) {
  const {cuts} = schedule(input);
  if (!Array.isArray(proposed) || proposed.length !== cuts.length ||
      proposed[0] !== 0 || Array.from(proposed).some((x,i) =>
        !Number.isSafeInteger(x) || (i>0 && x<=proposed[i-1])))
    throw new Error('Expected increasing integer boundaries including zero and end');
  const edge=cuts.findIndex((x,i)=>x!==proposed[i]);
  if (edge === -1) return {ok:true};
  const pulse = Math.min(cuts[edge],proposed[edge]);
  return {ok:false, edge, pulse, expected:owner(cuts,pulse), observed:owner(proposed,pulse)};
}

export const fixture = Object.freeze({
  mode:'cfr', epoch:'shared-zero', numerator:30000, denominator:1001, hz:48000, start:1, count:5
});
