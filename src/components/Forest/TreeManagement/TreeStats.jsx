// components/TreeManagement/TreeStats.jsx
import React from 'react';
import { Trees, Ruler, CircleDot, TreePine } from 'lucide-react';
import { StatCard, formatNumber } from '../../ui/nk';

const TreeStats = ({ stats, totalTrees }) => (
  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
    <StatCard icon={Trees} label="Total trees" value={formatNumber(totalTrees || stats?.total_trees || 0)} />
    <StatCard icon={Ruler} label="Average height" value={`${stats?.avg_height || 0} m`} tone="slate" />
    <StatCard icon={CircleDot} label="Average diameter" value={`${stats?.avg_diameter || 0} cm`} tone="slate" />
    <StatCard icon={TreePine} label="Forests with trees" value={formatNumber(stats?.trees_by_forest?.length || 0)} tone="slate" />
  </div>
);

export default TreeStats;
