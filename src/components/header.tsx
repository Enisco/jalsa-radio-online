import Image from "next/image";
import jalsaMainLogo from "../assets/Jalsa_salana_logo.png";

export default function HeaderCard() {
  const websiteTitle = "Jalsa Radio";
  const websiteSubitle =
    "...bringing the Jalsa Nigeria experience to you LIVE, anywhere in the world";

  return (
    <header className="main-header">
      <div className="header-content">
        <Image src={jalsaMainLogo} alt="Jalsa Salana logo" className="site-logo" style={{ width: "auto" }} priority />

        <h1 className="site-title">{websiteTitle}</h1>
        <p className="site-subtitle">{websiteSubitle}</p>
      </div>
    </header>
  );
}
