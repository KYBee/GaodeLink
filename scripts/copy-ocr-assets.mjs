// 입국신고서 도우미의 캡처 글자 인식(tesseract.js)에 필요한 파일을 public/ocr 로 복사한다.
// 외부 CDN 없이 우리 사이트에서만 받아 오도록 빌드 전에 실행한다. (public/ocr 는 git에 넣지 않는다)
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const out = join(process.cwd(), "public", "ocr");
const pkgDir = (name) => dirname(require.resolve(`${name}/package.json`));

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "core"), { recursive: true });
mkdirSync(join(out, "lang"), { recursive: true });

copyFileSync(join(pkgDir("tesseract.js"), "dist", "worker.min.js"), join(out, "worker.min.js"));

// 기본 인식 방식(LSTM)에 쓰는 코어만 복사한다. 기기 지원에 따라 셋 중 하나를 받는다.
for (const file of [
  "tesseract-core-lstm.wasm.js",
  "tesseract-core-simd-lstm.wasm.js",
  "tesseract-core-relaxedsimd-lstm.wasm.js",
]) {
  copyFileSync(join(pkgDir("tesseract.js-core"), file), join(out, "core", file));
}

for (const lang of ["kor", "eng", "chi_sim"]) {
  copyFileSync(
    join(pkgDir(`@tesseract.js-data/${lang}`), "4.0.0_best_int", `${lang}.traineddata.gz`),
    join(out, "lang", `${lang}.traineddata.gz`)
  );
}

console.log("OCR assets copied to public/ocr");
