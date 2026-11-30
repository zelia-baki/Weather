// components/TreeManagement/TreeList.jsx
import React, { useState, useEffect } from 'react';
import { Edit2, Trash2, MapPin, Download, TrendingUp, Trees } from 'lucide-react';
import { treeService } from './services/treeService';
import { calculateAgeYears } from './utils/treeCO2Calc';
import TreeSigmoidChart from './TreeSigmoidChart';
import { Pagination, EmptyState } from '../../ui/nk';

// Moist Tropical Forest Model (Chave et al. 2014)
// AGB = 0.0673 * (ρ * D² * H)^0.976
const calculateAGB = (diameter, height, woodDensity = 0.5) => {
  if (!diameter || !height) return 0;
  const D = parseFloat(diameter); // DBH en cm
  const H = parseFloat(height);   // Hauteur en m
  const rho = woodDensity;        // Densité du bois en g/cm³ (0.6 par défaut)

  const AGB = 0.0673 * Math.pow((rho * D * D * H), 0.976);
  return AGB; // Retourne en kg
};

// Calcul complet du CO2 séquestré
const calculateCO2 = (diameter, height, woodDensity = 0.6) => {
  if (!diameter || !height) return { agb: 0, co2: 0 };

  // Étape 1: AGB (Above-Ground Biomass)
  const AGB = calculateAGB(diameter, height, woodDensity);

  // Étape 2: BGB (Below-Ground Biomass) = 0.2 × AGB
  const BGB = 0.2 * AGB;

  // Étape 3: Total Biomass (TB) = AGB + BGB = 1.2 × AGB
  const TB = AGB + BGB;

  // Étape 4: Total Dry Weight (TDW) = TB × 0.725
  const TDW = TB * 0.725;

  // Étape 5: Total Carbon (TC) = TDW × 0.5
  const TC = TDW * 0.5;

  // Étape 6: CO2 Weight = TC × 3.67 (en kg)
  const CO2_kg = TC * 3.67;

  // Conversion en tonnes (1 tonne = 1000 kg)
  const CO2_tonnes = CO2_kg / 1000;

  return {
    agb: AGB.toFixed(2),
    co2: CO2_tonnes.toFixed(3) // 3 décimales pour les tonnes
  };
};
const handleExportTree = (tree) => {
  if (!tree.point) {
    return; // pas de géolocalisation, rien à exporter
  }

  const geojson = {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [parseFloat(tree.point.longitude), parseFloat(tree.point.latitude)],
      },
      properties: {
        tree_id: tree.id,
        name: tree.name,
        type: tree.type || null,
        forest_id: tree.forest_id,
        forest_name: tree.forest_name || null,
        height: tree.height,
        diameter: tree.diameter,
        date_planted: tree.date_planted || null,
        date_cut: tree.date_cut || null,
      },
    }],
  };

  const blob = new Blob([JSON.stringify(geojson, null, 2)], { type: 'application/geo+json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${tree.name.replace(/\s+/g, '_')}_point.geojson`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

const TreeList = ({
  trees,
  onEdit,
  onDelete,
  onLocate,
  currentPage,
  totalPages,
  totalTrees,
  onPageChange
}) => {
  const [growthParamsBySpecies, setGrowthParamsBySpecies] = useState({});
  const [defaultGrowthParams, setDefaultGrowthParams] = useState(null);
  const [selectedTree, setSelectedTree] = useState(null);

  useEffect(() => {
    treeService.getSpeciesGrowthParams()
      .then(({ data }) => {
        setGrowthParamsBySpecies(data.species || {});
        setDefaultGrowthParams(data.default || null);
      })
      .catch(() => {}); // sigmoid reste indisponible si l'appel échoue, pas bloquant
  }, []);

  const handleShowSigmoid = (tree) => {
    const growthParams = growthParamsBySpecies[tree.type] || defaultGrowthParams;
    setSelectedTree({
      tree_id: tree.id,
      name: tree.name,
      species: tree.type,
      age_years: calculateAgeYears(tree.date_planted),
      growth_params: growthParams,
    });
  };

  const iconBtn = (danger) =>
    `inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 disabled:cursor-not-allowed disabled:opacity-40 ${
      danger ? 'text-slate-500 hover:bg-red-50 hover:text-red-700' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'}`;

  if (!trees.length) {
    return (
      <div className="p-4">
        <EmptyState icon={Trees} title="No trees here yet"
          text="Add a tree from the map, or import a CSV file." />
      </div>
    );
  }

  return (
    <div>
      {selectedTree && (
        <TreeSigmoidChart tree={selectedTree} onClose={() => setSelectedTree(null)} />
      )}
      <div className="overflow-x-auto">
        <table className="nk-table">
          <thead>
            <tr>
              <th scope="col">Tree</th>
              <th scope="col">Forest</th>
              <th scope="col" className="text-right">Height</th>
              <th scope="col" className="text-right">Diameter</th>
              <th scope="col" className="text-right">AGB (kg)</th>
              <th scope="col" className="text-right">tCO₂e</th>
              <th scope="col">Planted</th>
              <th scope="col" className="text-right"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {trees.map(tree => {
              const { agb, co2 } = calculateCO2(tree.diameter, tree.height);
              return (
                <tr key={tree.id}>
                  <td>
                    <button type="button" onClick={() => handleShowSigmoid(tree)}
                      className="group flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-lg">
                      <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-100">
                        <TrendingUp className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold text-slate-900 group-hover:text-emerald-800">{tree.name}</span>
                        <span className="block text-xs text-slate-500">{tree.type || 'Unknown species'} · growth curve</span>
                      </span>
                    </button>
                  </td>
                  <td>{tree.forest_name || <span className="text-slate-400">—</span>}</td>
                  <td className="text-right tabular-nums">{tree.height} m</td>
                  <td className="text-right tabular-nums">{tree.diameter} cm</td>
                  <td className="text-right font-semibold tabular-nums text-slate-900">{agb}</td>
                  <td className="text-right font-semibold tabular-nums text-emerald-800">{co2}</td>
                  <td className="whitespace-nowrap">{tree.date_planted || <span className="text-slate-400">Unknown</span>}</td>
                  <td className="text-right">
                    <div className="flex justify-end gap-0.5">
                      <button type="button" onClick={() => onLocate(tree)} disabled={!tree.point}
                        aria-label={`Show ${tree.name} on the map`} title="Show on map" className={iconBtn()}>
                        <MapPin className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => handleExportTree(tree)} disabled={!tree.point}
                        aria-label={`Export ${tree.name} as GeoJSON`} title="Export as GeoJSON" className={iconBtn()}>
                        <Download className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => onEdit(tree)}
                        aria-label={`Edit ${tree.name}`} title="Edit" className={iconBtn()}>
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => onDelete(tree.id)}
                        aria-label={`Delete ${tree.name}`} title="Delete" className={iconBtn(true)}>
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-slate-100 px-2 pb-2">
        <Pagination page={currentPage} totalPages={totalPages} total={totalTrees || trees.length}
          perPage={10} onPage={onPageChange} noun="trees" />
      </div>
    </div>
  );
};

export default TreeList;
