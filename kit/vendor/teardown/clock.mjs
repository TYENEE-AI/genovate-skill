// elvarofficial/teardown a91262ac1109051e014662d42ecb0b7bc1f113b1 sims/kit/director.js · MIT, see THIRD_PARTY_NOTICES.md
export const before = (arr, t) => {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (arr[m] <= t) lo = m + 1;
    else hi = m;
  }
  return lo - 1;
};
