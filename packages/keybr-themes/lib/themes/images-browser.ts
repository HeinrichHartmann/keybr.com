import chocolateSvg from "../../assets/bg-chocolate.svg";
import coffeeSvg from "../../assets/bg-coffee.svg";
import gardenSvg from "../../assets/bg-garden.svg";
import typescriptPaper from "../../assets/bg-typescript-paper.png";
import { UrlAsset } from "./asset.ts";

export const images = {
  music: new UrlAsset(typescriptPaper),
  handwriting: new UrlAsset(typescriptPaper),
  typewriter: new UrlAsset(typescriptPaper),
  chocolate: new UrlAsset(chocolateSvg),
  coffee: new UrlAsset(coffeeSvg),
  garden: new UrlAsset(gardenSvg),
} as const;
