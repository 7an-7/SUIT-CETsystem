function normalizeToken(token) {
  return token
    .toLowerCase()
    .replace(/^[^a-z0-9\u4e00-\u9fff']+|[^a-z0-9\u4e00-\u9fff']+$/g, '');
}

export function tokenizeText(text) {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(function (raw) {
      return { raw: raw, norm: normalizeToken(raw) };
    })
    .filter(function (token) {
      return token.norm;
    });
}

export function computeDiff(userTokens, refTokens) {
  const n = userTokens.length;
  const m = refTokens.length;
  const dp = Array.from({ length: n + 1 }, function () {
    return new Uint16Array(m + 1);
  });

  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] = userTokens[i].norm === refTokens[j].norm
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const userMark = new Array(n).fill('extra');
  const refMark = new Array(m).fill('missing');
  let i = 0;
  let j = 0;

  while (i < n && j < m) {
    if (userTokens[i].norm === refTokens[j].norm) {
      userMark[i] = 'match';
      refMark[j] = 'match';
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }

  return { userMark: userMark, refMark: refMark };
}
