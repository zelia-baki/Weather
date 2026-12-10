// Conservation form steps configuration
// forests : forêts du compte (/api/forest/) — choisies par leur nom, l'ID est rempli avec.
// trees   : arbres enregistrés de la forêt choisie (/api/tree/?forest_id=) — un arbre
//           donne ses coordonnées GPS, sa hauteur, son diamètre et son type.
const treeLabel = (t) => [t.name, t.type, t.height ? `${t.height} m` : "", t.date_cut ? "already cut" : ""]
  .filter(Boolean).join(" · ");

export const createConservationFormSteps = (forests = [], trees = [], forestId = "") => [
  // Step 1: Forest Information
  {
    title: "Forest Information",
    fields: [
      {
        type: "select",
        name: "forest_id",
        label: "Forest",
        required: true,
        wide: true,
        options: forests.map((f) => ({ value: String(f.id), label: f.tree_type ? `${f.name} — ${f.tree_type}` : f.name })),
        placeholder: forests.length ? "Choose the forest" : "No forest yet — add one in Forests",
      },
      {
        type: "select",
        name: "tree_id",
        label: "Registered tree (optional)",
        wide: true,
        options: trees.map((t) => ({ value: String(t.id), label: treeLabel(t) })),
        disabled: !forestId || trees.length === 0,
        placeholder: !forestId ? "Choose the forest first"
          : trees.length ? "Choose a tree — fills GPS, height and diameter" : "No tree registered in this forest",
      },
      {
        type: "text",
        name: "gps_coordinates",
        label: "GPS Coordinates (lat, lng)",
        required: true,
        wide: true,
        placeholder: "Filled in from the forest or the tree — or enter: lat, lng",
      }
    ]
  },

  // Step 2: Tree Information
  {
    title: "Tree Information",
    fields: [
      {
        type: "text",
        name: "tree_type",
        label: "Tree Type",
        required: true
      },
      {
        type: "number",
        name: "height",
        label: "Height (m)",
        required: true
      },
      {
        type: "number",
        name: "diameter",
        label: "Diameter (cm)",
        required: true
      }
    ]
  },

  // Step 3: Cutting Information
  {
    title: "Cutting Information",
    fields: [
      {
        type: "date",
        name: "date_cutting",
        label: "Date of Cutting",
        required: true
      },
      {
        type: "text",
        name: "batch_number",
        label: "Batch Number (receipts to print, max 100)",
        required: true
      }
    ]
  }
];

export const conservationStepNames = ["Forest Info", "Tree Info", "Cutting Info"];
