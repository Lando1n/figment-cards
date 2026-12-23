// Bundled NHL team and league logos keyed by the path after `/i/` in
// ha-teamtracker logo URLs. Source images live under ./logos and are inlined
// by the build so the card works without local files or network access.
import nhlAna from "./logos/nhl/ana.png";
import nhlBos from "./logos/nhl/bos.png";
import nhlBuf from "./logos/nhl/buf.png";
import nhlCar from "./logos/nhl/car.png";
import nhlCbj from "./logos/nhl/cbj.png";
import nhlCgy from "./logos/nhl/cgy.png";
import nhlChi from "./logos/nhl/chi.png";
import nhlCol from "./logos/nhl/col.png";
import nhlDal from "./logos/nhl/dal.png";
import nhlDet from "./logos/nhl/det.png";
import nhlEdm from "./logos/nhl/edm.png";
import nhlFla from "./logos/nhl/fla.png";
import nhlLa from "./logos/nhl/la.png";
import nhlMin from "./logos/nhl/min.png";
import nhlMtl from "./logos/nhl/mtl.png";
import nhlNj from "./logos/nhl/nj.png";
import nhlNsh from "./logos/nhl/nsh.png";
import nhlNyi from "./logos/nhl/nyi.png";
import nhlNyr from "./logos/nhl/nyr.png";
import nhlOtt from "./logos/nhl/ott.png";
import nhlPhi from "./logos/nhl/phi.png";
import nhlPit from "./logos/nhl/pit.png";
import nhlSea from "./logos/nhl/sea.png";
import nhlSj from "./logos/nhl/sj.png";
import nhlStl from "./logos/nhl/stl.png";
import nhlTb from "./logos/nhl/tb.png";
import nhlTor from "./logos/nhl/tor.png";
import nhlUtah from "./logos/nhl/utah.png";
import nhlVan from "./logos/nhl/van.png";
import nhlVgk from "./logos/nhl/vgk.png";
import nhlWpg from "./logos/nhl/wpg.png";
import nhlWsh from "./logos/nhl/wsh.png";
import nhlLeague from "./logos/nhl/league.png";

export const BUNDLED_LOGOS = Object.freeze({
  "teamlogos/nhl/500/ana.png": nhlAna,
  "teamlogos/nhl/500/bos.png": nhlBos,
  "teamlogos/nhl/500/buf.png": nhlBuf,
  "teamlogos/nhl/500/car.png": nhlCar,
  "teamlogos/nhl/500/cbj.png": nhlCbj,
  "teamlogos/nhl/500/cgy.png": nhlCgy,
  "teamlogos/nhl/500/chi.png": nhlChi,
  "teamlogos/nhl/500/col.png": nhlCol,
  "teamlogos/nhl/500/dal.png": nhlDal,
  "teamlogos/nhl/500/det.png": nhlDet,
  "teamlogos/nhl/500/edm.png": nhlEdm,
  "teamlogos/nhl/500/fla.png": nhlFla,
  "teamlogos/nhl/500/la.png": nhlLa,
  "teamlogos/nhl/500/min.png": nhlMin,
  "teamlogos/nhl/500/mtl.png": nhlMtl,
  "teamlogos/nhl/500/nj.png": nhlNj,
  "teamlogos/nhl/500/nsh.png": nhlNsh,
  "teamlogos/nhl/500/nyi.png": nhlNyi,
  "teamlogos/nhl/500/nyr.png": nhlNyr,
  "teamlogos/nhl/500/ott.png": nhlOtt,
  "teamlogos/nhl/500/phi.png": nhlPhi,
  "teamlogos/nhl/500/pit.png": nhlPit,
  "teamlogos/nhl/500/sea.png": nhlSea,
  "teamlogos/nhl/500/sj.png": nhlSj,
  "teamlogos/nhl/500/stl.png": nhlStl,
  "teamlogos/nhl/500/tb.png": nhlTb,
  "teamlogos/nhl/500/tor.png": nhlTor,
  "teamlogos/nhl/500/utah.png": nhlUtah,
  "teamlogos/nhl/500/van.png": nhlVan,
  "teamlogos/nhl/500/vgk.png": nhlVgk,
  "teamlogos/nhl/500/wpg.png": nhlWpg,
  "teamlogos/nhl/500/wsh.png": nhlWsh,
  "teamlogos/leagues/500/nhl.png": nhlLeague,
});

export function bundledLogo(logoUrl) {
  if (!logoUrl) {
    return "";
  }
  const path = String(logoUrl).split("/i/").pop();
  return BUNDLED_LOGOS[path] || "";
}
