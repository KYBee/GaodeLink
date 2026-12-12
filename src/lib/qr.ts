import QRCode from "qrcode";

/** 폰 카메라로 찍을 QR을 SVG 문자열로 만든다. 서버(빌드)와 브라우저 둘 다에서 쓴다. */
export async function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
    color: { dark: "#1f1a17", light: "#ffffff" },
  });
}
