import { Jimp } from "jimp";
import fs from "fs";
import path from "path";

const SRC_IMAGE = "src/piano_icon.jpg";
const PUBLIC_DIR = "public";
const ICONS_DIR = "public/icons";

const ICON_SIZES = [16, 32, 48, 72, 96, 128, 144, 152, 180, 192, 256, 384, 512, 1024];
const MASKABLE_SIZES = [192, 512, 1024];

async function generate() {
  console.log("Starting icon generation...");

  if (!fs.existsSync(SRC_IMAGE)) {
    console.error(`Source image ${SRC_IMAGE} does not exist!`);
    process.exit(1);
  }

  // Ensure directories exist
  if (!fs.existsSync(PUBLIC_DIR)) {
    fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  }
  if (!fs.existsSync(ICONS_DIR)) {
    fs.mkdirSync(ICONS_DIR, { recursive: true });
  }

  // Copy high-res source to root-level jpg images
  console.log("Copying master JPEGs...");
  fs.copyFileSync(SRC_IMAGE, path.join(PUBLIC_DIR, "piano_icon.jpg"));
  fs.copyFileSync(SRC_IMAGE, path.join(PUBLIC_DIR, "icon.jpg"));
  console.log("Copied master JPEGs successfully!");

  // Read base image
  const baseImg = await Jimp.read(SRC_IMAGE);

  // Generate standard icons
  for (const size of ICON_SIZES) {
    const destPath = path.join(ICONS_DIR, `icon-${size}.png`);
    console.log(`Generating standard icon: ${size}x${size} -> ${destPath}`);
    const img = baseImg.clone();
    img.resize({ w: size, h: size });
    await img.write(destPath as any);
  }

  // Generate maskable icons
  for (const size of MASKABLE_SIZES) {
    const destPath = path.join(ICONS_DIR, `maskable-${size}.png`);
    console.log(`Generating maskable icon: ${size}x${size} -> ${destPath}`);
    const img = baseImg.clone();
    img.resize({ w: size, h: size });
    await img.write(destPath as any);
  }

  console.log("Icon generation completed successfully!");
}

generate().catch((err) => {
  console.error("Failed to generate icons:", err);
  process.exit(1);
});
