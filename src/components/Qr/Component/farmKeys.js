import { useEffect, useState } from "react";
import axiosInstance from "../../../axiosInstance";
import { parseRing } from "../../Shop/PlotMap";

// Les fermes du formulaire sont rangées par position : farm_0_id, farm_1_qty…
// Supprimer la ferme `index` doit décaler les suivantes d'un cran ; sinon la
// ferme 1 garde ses clés farm_1_* alors qu'elle s'affiche en position 0, et ses
// ID / téléphone / district / poids disparaissent du formulaire et du reçu.
const FARM_KEY = /^farm_(\d+)_(.+)$/;

export function removeFarmKeys(data, index) {
  const next = {};
  for (const [key, value] of Object.entries(data)) {
    const m = key.match(FARM_KEY);
    if (!m) { next[key] = value; continue; }
    const i = Number(m[1]);
    if (i === index) continue;
    next[i > index ? `farm_${i - 1}_${m[2]}` : key] = value;
  }
  return next;
}

// Champs repris de la fiche de la ferme (commun à Produce, Fertilizer et Export) :
// téléphone, district, nom (désignation affichée à la place de l'ID) et coordonnées.
export const FARM_DETAIL_FIELDS = ["phone", "district", "name", "geolocation", "farmergroup"];

export const clearFarmDetails = (index) =>
  Object.fromEntries(FARM_DETAIL_FIELDS.map((f) => [`farm_${index}_${f}`, ""]));

export async function fetchFarmDetails(farmId, index) {
  const res = await axiosInstance.get(`/api/farm/${encodeURIComponent(farmId)}`);
  if (res.data?.status !== "success") return null;
  const p = res.data.data;
  return {
    [`farm_${index}_phone`]:       p.phonenumber1 || p.phonenumber2 || "",
    [`farm_${index}_district`]:    p.district_id || "",
    [`farm_${index}_name`]:        p.name || "",
    [`farm_${index}_geolocation`]: p.geolocation || "",
    [`farm_${index}_farmergroup`]: p.farmergroup_id ?? "",
  };
}

// Contour (polygone) des fermes, tel qu'enregistré dans Farms : chargé une fois par ferme.
// null = pas de contour (moins de 3 points) ou pas d'accès.
const ringCache = new Map();
const RING_EVENT = "nk-farm-ring-changed";

/** Après une modification de la ferme (polygone redessiné) : relire son contour partout. */
export const forgetFarmRing = (id) => {
  ringCache.delete(String(id));
  window.dispatchEvent(new Event(RING_EVENT));
};

export function useFarmRings(farmIds) {
  const key = farmIds.filter(Boolean).join(",");
  const [rings, setRings] = useState({});
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const bump = () => setVersion((v) => v + 1);
    window.addEventListener(RING_EVENT, bump);
    return () => window.removeEventListener(RING_EVENT, bump);
  }, []);
  useEffect(() => {
    let alive = true;
    const ids = key ? key.split(",") : [];
    Promise.all(ids.map(async (id) => {
      if (!ringCache.has(id)) {
        ringCache.set(id, axiosInstance.get(`/api/farm/${encodeURIComponent(id)}/export/polygon`)
          .then((r) => parseRing(r.data?.geojson?.features?.[0]))
          .catch(() => null));
      }
      return [id, await ringCache.get(id)];
    })).then((pairs) => alive && setRings(Object.fromEntries(pairs)));
    return () => { alive = false; };
  }, [key, version]);
  return rings;
}

// Groupements (coopératives) : une liste chargée une fois pour toutes les pages
let groupsPromise = null;
export function useFarmerGroups() {
  const [groups, setGroups] = useState([]);
  useEffect(() => {
    groupsPromise ||= axiosInstance.get("/api/farmergroup/")
      .then((r) => (Array.isArray(r.data) ? r.data : r.data?.farmergroups || []))
      .catch(() => { groupsPromise = null; return []; });
    let alive = true;
    groupsPromise.then((g) => alive && setGroups(g));
    return () => { alive = false; };
  }, []);
  return groups;
}

export const groupName = (groups, id) =>
  (id === "" || id == null ? "" : groups.find((g) => String(g.id) === String(id))?.name || `Group ${id}`);

/**
 * Un lot peut réunir des fermes de groupements différents : chaque ferme garde le sien
 * (farm_<i>_farmergroup, repris de sa fiche). Résumé du lot :
 *   farmergroup_id   : le groupement qui pèse le plus (compatibilité avec les anciens reçus)
 *   farmergroup_name : tous les groupements, avec leur poids
 */
export function lotGroups(data, blocks, groups) {
  const byGroup = new Map();
  blocks.forEach((_, i) => {
    if (!data[`farm_${i}_id`]) return;
    const id = data[`farm_${i}_farmergroup`];
    const key = id === "" || id == null ? "" : String(id);
    const g = byGroup.get(key) || { id: key, kg: 0, farms: 0 };
    g.kg += parseFloat(data[`farm_${i}_qty`]) || 0;
    g.farms += 1;
    byGroup.set(key, g);
  });
  const list = [...byGroup.values()].sort((a, b) => b.kg - a.kg);
  const main = list.find((g) => g.id !== "");
  const label = (g) => `${g.id === "" ? "No group on record" : groupName(groups, g.id)}`
    + (g.kg ? ` (${g.kg} kg)` : ` (${g.farms} farm${g.farms > 1 ? "s" : ""})`);
  return {
    farmergroup_id: main ? main.id : "",
    farmergroup_name: list.map(label).join("; "),
  };
}
