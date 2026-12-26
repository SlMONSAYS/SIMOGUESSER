import { readFileSync, writeFileSync } from "node:fs";
const notices = [
  "@turf/boolean-point-in-polygon",
  "@turf/helpers",
  "@turf/invariant",
  "point-in-polygon-hao",
  "robust-predicates",
  "react",
  "react-dom",
  "scheduler",
  "leaflet",
  "lucide-react",
  "@fontsource-variable/fraunces",
  "@fontsource-variable/manrope",
  "pannellum",
].map(
  (name) =>
    name +
    "\n" +
    readFileSync(
      "node_modules/" +
        name +
        "/" +
        (name === "pannellum" ? "COPYING" : "LICENSE"),
      "utf8",
    ).trim().replace(/[ \t\r]+$/gm, ""),
);
writeFileSync(
  "public/NOTICE.txt",
  notices.join("\n\n--------------------\n\n") + "\n",
);
