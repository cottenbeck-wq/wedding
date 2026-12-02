#!/usr/bin/env bash
# 폰트 준비 (Black Han Sans, Noto Sans KR) — npm에서 받아 fonts/ 아래에 풉니다.
set -e
cd "$(dirname "$0")"
mkdir -p fonts && cd fonts
npm pack @fontsource/black-han-sans@5.3.0 @fontsource/noto-sans-kr@5.3.1 >/dev/null
mkdir -p bhs noto
tar xzf fontsource-black-han-sans-5.3.0.tgz -C bhs --strip-components=1
tar xzf fontsource-noto-sans-kr-5.3.1.tgz -C noto --strip-components=1
rm -f *.tgz
echo "fonts ready"
