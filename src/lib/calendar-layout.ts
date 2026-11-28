/**
 * Side-by-side layout for overlapping events in one calendar column.
 * Events that overlap (directly or through a chain) form a cluster; each event gets a lane
 * index and the cluster's lane count, so width = 1 / lanes and left = lane / lanes.
 */
export interface Span {
  start: number;
  end: number;
}

export type Laid<T> = T & { lane: number; lanes: number };

export function layoutColumn<T extends Span>(items: readonly T[]): Laid<T>[] {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Laid<T>[] = [];
  let cluster: Laid<T>[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -Infinity;

  const flush = () => {
    const lanes = laneEnds.length || 1;
    for (const c of cluster) c.lanes = lanes;
    out.push(...cluster);
    cluster = [];
    laneEnds = [];
  };

  for (const item of sorted) {
    if (item.start >= clusterEnd && cluster.length) flush();
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.end);
    } else {
      laneEnds[lane] = item.end;
    }
    cluster.push({ ...item, lane, lanes: 1 });
    clusterEnd = Math.max(cluster.length === 1 ? -Infinity : clusterEnd, item.end);
  }
  if (cluster.length) flush();
  return out;
}
