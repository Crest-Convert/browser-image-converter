import { convertImages, createZip } from "../src/index";

declare global {
  interface Window { crestConvertTest?: { names: string[]; zipType: string; zipSize: number; dimensions: number[][] }; }
}

document.querySelector<HTMLButtonElement>("#convert")!.addEventListener("click", async () => {
  const files = document.querySelector<HTMLInputElement>("#files")!.files!;
  const converted = await convertImages(files, { format: "jpg" });
  const zip = await createZip(converted);
  window.crestConvertTest = {
    names: converted.map((image) => image.filename),
    zipType: zip.type,
    zipSize: zip.size,
    dimensions: converted.map((image) => [image.width, image.height])
  };
  document.querySelector("#result")!.textContent = "done";
});
