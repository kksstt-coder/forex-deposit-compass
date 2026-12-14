import logo from "@/assets/vw-logo.png.asset.json";

export function BrandLogo({ className }: { className?: string }) {
  return <img src={logo.url} alt="VW Markets" width={960} height={510} className={`object-contain ${className ?? ""}`} />;
}