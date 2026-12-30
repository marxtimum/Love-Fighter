// Project Love Fighter v3.5.0 – Spline Road Graph, Directed Lanes & A* GPS Routing

import {
  buildArcLengthTable,
  dist2D,
  evalCubicBezier2D,
  offsetPolyline,
  polylineLength,
  projectPointToPolyline,
  sampleByArcLength,
} from './splineMath.js';
import { getWorldBlueprint } from '../schema/worldBlueprint.js';

function sliceTablePoints(table, s0, s1, step = 0.45) {
  const out = [];
  const total = table.totalLength;
  if (total <= 1e-6) return out;

  let len = s1 - s0;
  if (table.closed && len < 0) len += total;
  if (len <= 1e-6) {
    const p = sampleByArcLength(table, s0);
    return [{ x: p.x, y: p.y, tx: p.tx, ty: p.ty, nx: p.nx, ny: p.ny }];
  }

  const count = Math.max(2, Math.ceil(len / step));
  for (let i = 0; i <= count; i++) {
    const s = s0 + (len * i) / count;
    const sp = sampleByArcLength(table, s);
    out.push({ x: sp.x, y: sp.y, tx: sp.tx, ty: sp.ty, nx: sp.nx, ny: sp.ny });
  }
  return out;
}

function projectToTableArcLength(x, y, table) {
  const proj = projectPointToPolyline(x, y, table.points);
  const l0 = table.lengths[proj.segIndex] ?? 0;
  const l1 = table.lengths[proj.segIndex + 1] ?? table.totalLength;
  const s = l0 + proj.t * (l1 - l0);
  return { ...proj, s };
}

/**
 * Build a full connected RoadGraph from WORLD_BLUEPRINT.
 * Returns { nodes, nodeMap, edges, edgeMap, adjacency, directedLanes, junctionTurnSplines, pedestrianPaths }.
 */
export function buildRoadGraph(bp = getWorldBlueprint()) {
  const roadNodes = bp.roadNodes || {};
  const nodes = [];
  const nodeMap = new Map();
  const adjacency = new Map();

  for (const [id, coord] of Object.entries(roadNodes)) {
    const node = {
      id,
      x: coord[0],
      y: coord[1],
      degree: 0,
      junctionRadius: 0,
      outerJunctionRadius: 0,
      edgeIds: [],
    };
    nodes.push(node);
    nodeMap.set(id, node);
    adjacency.set(id, []);
  }

  const edges = [];
  const edgeMap = new Map();
  const directedLanes = [];
  const pedestrianPaths = [];

  for (const road of bp.roadSplines || []) {
    const table =
      road._table ||
      buildArcLengthTable(road.controlPoints, { closed: !!road.closed, samplesPerSeg: 14 });

    // Pedestrian-only 3D staircases (e.g. schloss_auffahrt, polarlicht_weg) are excluded from vehicle routing
    if (road.isStairway || road.pedestrianOnly) {
      pedestrianPaths.push({
        id: `${road.id}_stair`,
        roadId: road.id,
        side: 'stairway',
        isStairway: true,
        points: table.points.map((p) => ({ x: p.x, y: p.y })),
      });
      continue;
    }

    const laneOffset = Math.min(0.24, (road.halfWidth || 0.36) * 0.50);

    // Build sidewalk pedestrian paths on both sides (skip country roads without sidewalks)
    if (road.sidewalkWidth > 0 && road.style !== 'country') {
      const swOff = (road.halfWidth || 0.36) + road.sidewalkWidth * 0.55;
      pedestrianPaths.push({
        id: `${road.id}_sw_r`,
        roadId: road.id,
        side: 'right',
        points: offsetPolyline(table.points, table.normals, swOff),
      });
      pedestrianPaths.push({
        id: `${road.id}_sw_l`,
        roadId: road.id,
        side: 'left',
        points: offsetPolyline(table.points, table.normals, -swOff),
      });
    }

    const attachedIds = (road.nodes || []).filter((nid) => nodeMap.has(nid));
    if (attachedIds.length < 2) continue;

    // Project attached junction nodes onto arc-length along this spline
    const stops = attachedIds
      .map((nid) => {
        const nd = nodeMap.get(nid);
        const proj = projectToTableArcLength(nd.x, nd.y, table);
        return { nid, x: nd.x, y: nd.y, s: proj.s };
      })
      .sort((a, b) => a.s - b.s);

    const pairCount = road.closed ? stops.length : stops.length - 1;
    for (let i = 0; i < pairCount; i++) {
      const a = stops[i];
      const b = stops[(i + 1) % stops.length];
      if (a.nid === b.nid) continue;

      const rawSamples = sliceTablePoints(table, a.s, b.s, 0.45);
      if (rawSamples.length < 2) continue;

      // Pin exact endpoint coordinates to node centers for airtight continuity
      rawSamples[0] = { ...rawSamples[0], x: a.x, y: a.y };
      rawSamples[rawSamples.length - 1] = { ...rawSamples[rawSamples.length - 1], x: b.x, y: b.y };

      const pts = rawSamples.map((p) => ({ x: p.x, y: p.y }));
      const norms = rawSamples.map((p) => ({ x: p.nx, y: p.ny }));
      const length = polylineLength(pts, false);
      const edgeId = `${road.id}_${a.nid}_${b.nid}`;

      const edge = {
        id: edgeId,
        roadId: road.id,
        roadName: road.name,
        style: road.style,
        isBridge: !!road.isBridge,
        halfWidth: road.halfWidth || 0.36,
        sidewalkWidth:
          typeof road.sidewalkWidth === 'number'
            ? road.sidewalkWidth
            : road.style === 'country'
              ? 0
              : 0.16,
        speedLimit: road.speedLimit || 40,
        noAiTraffic: !!road.noAiTraffic,
        from: a.nid,
        to: b.nid,
        points: pts,
        normals: norms,
        length,
      };
      edges.push(edge);
      edgeMap.set(edgeId, edge);

      adjacency.get(a.nid).push({ to: b.nid, edgeId, weight: length, dir: 1 });
      adjacency.get(b.nid).push({ to: a.nid, edgeId, weight: length, dir: -1 });
      nodeMap.get(a.nid).edgeIds.push(edgeId);
      nodeMap.get(b.nid).edgeIds.push(edgeId);

      // Right-hand directed lanes: (+nx, +ny) is right side when moving forward (+tx, +ty)
      const fwdPts = offsetPolyline(pts, norms, laneOffset);
      const revPts = offsetPolyline(pts, norms, -laneOffset).reverse();
      directedLanes.push({
        id: `${edgeId}_fwd`,
        edgeId,
        roadId: road.id,
        from: a.nid,
        to: b.nid,
        speedLimit: edge.speedLimit,
        isBridge: edge.isBridge,
        noAiTraffic: !!road.noAiTraffic,
        points: fwdPts,
        length: polylineLength(fwdPts, false),
      });
      directedLanes.push({
        id: `${edgeId}_rev`,
        edgeId,
        roadId: road.id,
        from: b.nid,
        to: a.nid,
        speedLimit: edge.speedLimit,
        isBridge: edge.isBridge,
        noAiTraffic: !!road.noAiTraffic,
        points: revPts,
        length: polylineLength(revPts, false),
      });
    }
  }

  for (let idx = nodes.length - 1; idx >= 0; idx--) {
    const n = nodes[idx];
    const adj = adjacency.get(n.id) || [];
    n.degree = adj.length;
    if (n.degree === 0) {
      // Prune pedestrian-only terminal nodes (e.g. N_SCHLOSS_HOF, N_POLARLICHT) from drivable vehicle node graph
      nodes.splice(idx, 1);
      nodeMap.delete(n.id);
      adjacency.delete(n.id);
      continue;
    }
    if (n.degree >= 2) {
      let maxAdjacentHalfWidth = 0;
      let maxAdjacentOuterWidth = 0;
      for (const step of adj) {
        const e = edgeMap.get(step.edgeId);
        const hw = e?.halfWidth ?? 0.36;
        const sw = e?.sidewalkWidth ?? 0.16;
        if (hw > maxAdjacentHalfWidth) maxAdjacentHalfWidth = hw;
        if (hw + sw > maxAdjacentOuterWidth) maxAdjacentOuterWidth = hw + sw;
      }
      n.junctionRadius = Number((maxAdjacentHalfWidth + 0.12).toFixed(4));
      n.outerJunctionRadius = Number((maxAdjacentOuterWidth + 0.08).toFixed(4));
    } else {
      n.junctionRadius = 0;
      n.outerJunctionRadius = 0;
    }
  }

  // Add park paths & standalone 3D stairways into pedestrian paths
  for (const pp of bp.parkPaths || []) {
    pedestrianPaths.push({
      id: pp.id,
      roadId: null,
      side: 'park',
      points: pp.points.map((p) => ({ x: p.x, y: p.y })),
    });
  }
  for (const st of bp.stairways3D || []) {
    if (st.roadId && pedestrianPaths.some((p) => p.roadId === st.roadId)) continue;
    if (Array.isArray(st.points) && st.points.length >= 2) {
      pedestrianPaths.push({
        id: st.id,
        roadId: null,
        side: 'stairway',
        isStairway: true,
        points: st.points.map((p) => ({ x: p.x ?? p[0], y: p.y ?? p[1] })),
      });
    }
  }

  const getIncomingLaneTangent = (pts, fallbackNode) => {
    const last = pts.length - 1;
    const p0 = pts[last];
    for (let i = last - 1; i >= 0; i--) {
      const dx = p0.x - pts[i].x;
      const dy = p0.y - pts[i].y;
      const len = Math.hypot(dx, dy);
      if (len > 1e-6) return { x: dx / len, y: dy / len };
    }
    const fdx = fallbackNode.x - p0.x;
    const fdy = fallbackNode.y - p0.y;
    const flen = Math.hypot(fdx, fdy) || 1;
    return { x: fdx / flen, y: fdy / flen };
  };

  const getOutgoingLaneTangent = (pts, fallbackNode) => {
    const p3 = pts[0];
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i].x - p3.x;
      const dy = pts[i].y - p3.y;
      const len = Math.hypot(dx, dy);
      if (len > 1e-6) return { x: dx / len, y: dy / len };
    }
    const fdx = p3.x - fallbackNode.x;
    const fdy = p3.y - fallbackNode.y;
    const flen = Math.hypot(fdx, fdy) || 1;
    return { x: fdx / flen, y: fdy / flen };
  };

  // Build smooth cubic-Bezier turn splines at intersections along true incoming/outgoing tangents
  const junctionTurnSplines = [];
  const lanesByEnd = new Map();
  const lanesByStart = new Map();
  for (const lane of directedLanes) {
    if (!lanesByEnd.has(lane.to)) lanesByEnd.set(lane.to, []);
    lanesByEnd.get(lane.to).push(lane);
    if (!lanesByStart.has(lane.from)) lanesByStart.set(lane.from, []);
    lanesByStart.get(lane.from).push(lane);
  }

  for (const node of nodes) {
    if (node.degree < 2) continue;
    const incoming = lanesByEnd.get(node.id) || [];
    const outgoing = lanesByStart.get(node.id) || [];
    for (const inLane of incoming) {
      for (const outLane of outgoing) {
        if (inLane.edgeId === outLane.edgeId) continue;
        const p0 = inLane.points[inLane.points.length - 1];
        const p3 = outLane.points[0];
        const tIn = getIncomingLaneTangent(inLane.points, node);
        const tOut = getOutgoingLaneTangent(outLane.points, node);
        const handleLen = dist2D(p0.x, p0.y, p3.x, p3.y) * 0.42;
        const c1 = { x: p0.x + tIn.x * handleLen, y: p0.y + tIn.y * handleLen };
        const c2 = { x: p3.x - tOut.x * handleLen, y: p3.y - tOut.y * handleLen };
        const pts = [];
        for (let k = 0; k <= 8; k++) {
          pts.push(evalCubicBezier2D(p0, c1, c2, p3, k / 8));
        }
        junctionTurnSplines.push({
          nodeId: node.id,
          fromLane: inLane.id,
          toLane: outLane.id,
          points: pts,
          length: polylineLength(pts, false),
        });
      }
    }
  }

  return {
    nodes,
    nodeMap,
    edges,
    edgeMap,
    adjacency,
    directedLanes,
    junctionTurnSplines,
    pedestrianPaths,
  };
}

let _defaultGraph = null;
export function getRoadGraph(bp) {
  if (bp && bp !== getWorldBlueprint()) return buildRoadGraph(bp);
  if (!_defaultGraph) _defaultGraph = buildRoadGraph(getWorldBlueprint());
  return _defaultGraph;
}

function resolveTargetDoor(target, bp) {
  if (!target) return { x: 0, y: 0, id: null };
  if (typeof target === 'string') {
    const b = bp.specialBuildings.find((x) => x.id === target);
    if (b) return { x: b.doorX, y: b.doorY, id: b.id };
    const l = bp.landmarks.find((x) => x.id === target);
    if (l) return { x: l.doorX, y: l.doorY, id: l.id };
    const h = bp.residentialHouses.find((x) => x.houseId === target || x.id === target);
    if (h) return { x: h.doorX, y: h.doorY, id: h.houseId };
    const n = bp.roadNodes[target];
    if (n) return { x: n[0], y: n[1], id: target };
  }
  if (typeof target === 'object') {
    if (Number.isFinite(target.doorX) && Number.isFinite(target.doorY)) {
      return { x: target.doorX, y: target.doorY, id: target.id || target.houseId || null };
    }
    if (Number.isFinite(target.wx) && Number.isFinite(target.wy)) {
      return { x: target.wx, y: target.wy, id: target.id || null };
    }
    if (Number.isFinite(target.x) && Number.isFinite(target.y)) {
      return { x: target.x, y: target.y, id: target.id || null };
    }
  }
  return { x: 0, y: 0, id: null };
}

function findClosestEdgeProjection(x, y, graph) {
  let best = null;
  for (const edge of graph.edges) {
    const proj = projectPointToPolyline(x, y, edge.points);
    if (!best || proj.dist < best.dist) {
      let lenToProj = 0;
      for (let i = 0; i < proj.segIndex; i++) {
        lenToProj += dist2D(
          edge.points[i].x,
          edge.points[i].y,
          edge.points[i + 1].x,
          edge.points[i + 1].y
        );
      }
      const pA = edge.points[proj.segIndex];
      lenToProj += dist2D(pA.x, pA.y, proj.x, proj.y);
      best = {
        edge,
        dist: proj.dist,
        x: proj.x,
        y: proj.y,
        segIndex: proj.segIndex,
        t: proj.t,
        s: lenToProj,
      };
    }
  }
  return best;
}

function sliceEdgePolyline(edge, sA, sB) {
  const forward = sB >= sA;
  const lo = Math.min(sA, sB);
  const hi = Math.max(sA, sB);
  const out = [];
  let acc = 0;

  const sampleAt = (targetS) => {
    let run = 0;
    for (let i = 0; i < edge.points.length - 1; i++) {
      const a = edge.points[i];
      const b = edge.points[i + 1];
      const segLen = dist2D(a.x, a.y, b.x, b.y);
      if (run + segLen >= targetS - 1e-6 || i === edge.points.length - 2) {
        const f = segLen > 1e-9 ? Math.max(0, Math.min(1, (targetS - run) / segLen)) : 0;
        return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
      }
      run += segLen;
    }
    return { x: edge.points[0].x, y: edge.points[0].y };
  };

  out.push(sampleAt(lo));
  for (let i = 1; i < edge.points.length - 1; i++) {
    acc += dist2D(edge.points[i - 1].x, edge.points[i - 1].y, edge.points[i].x, edge.points[i].y);
    if (acc > lo + 1e-4 && acc < hi - 1e-4) {
      out.push({ x: edge.points[i].x, y: edge.points[i].y });
    }
  }
  out.push(sampleAt(hi));

  return forward ? out : out.reverse();
}

function appendUniquePts(dest, pts) {
  for (const p of pts) {
    const prev = dest[dest.length - 1];
    if (!prev || dist2D(prev.x, prev.y, p.x, p.y) > 0.04) {
      dest.push({ x: Number(p.x.toFixed(3)), y: Number(p.y.toFixed(3)) });
    }
  }
}

/**
 * Compute an A* GPS route over the spline RoadGraph from (fromWx, fromWy) to a building/door/point.
 * Returns { points: [{x, y}, ...], totalLength, targetDoor: {x, y}, nodeIds, edgeIds }.
 */
export function findSplineGpsRoute(fromWx, fromWy, targetBuildingOrPoint, graphOrBp) {
  const bp = graphOrBp && graphOrBp.specialBuildings ? graphOrBp : getWorldBlueprint();
  const graph = graphOrBp && graphOrBp.adjacency ? graphOrBp : getRoadGraph(bp);
  const targetDoor = resolveTargetDoor(targetBuildingOrPoint, bp);

  const startProj = findClosestEdgeProjection(fromWx, fromWy, graph);
  const endProj = findClosestEdgeProjection(targetDoor.x, targetDoor.y, graph);

  if (!startProj || !endProj) {
    const pts = [
      { x: fromWx, y: fromWy },
      { x: targetDoor.x, y: targetDoor.y },
    ];
    return {
      points: pts,
      totalLength: dist2D(fromWx, fromWy, targetDoor.x, targetDoor.y),
      targetDoor: { x: targetDoor.x, y: targetDoor.y },
      nodeIds: [],
      edgeIds: [],
    };
  }

  // Same edge shortcut
  if (startProj.edge.id === endProj.edge.id) {
    const pts = [];
    appendUniquePts(pts, [{ x: fromWx, y: fromWy }]);
    appendUniquePts(pts, sliceEdgePolyline(startProj.edge, startProj.s, endProj.s));
    appendUniquePts(pts, [{ x: targetDoor.x, y: targetDoor.y }]);
    return {
      points: pts,
      totalLength: polylineLength(pts, false),
      targetDoor: { x: targetDoor.x, y: targetDoor.y },
      nodeIds: [],
      edgeIds: [startProj.edge.id],
    };
  }

  // Virtual A* with __start__ and __end__ attached to their closest road edge endpoints
  const START_ID = '__start__';
  const END_ID = '__end__';

  const getNeighbors = (nid) => {
    if (nid === START_ID) {
      return [
        { to: startProj.edge.from, edgeId: startProj.edge.id, weight: startProj.s, dir: -1, virtual: 'start' },
        {
          to: startProj.edge.to,
          edgeId: startProj.edge.id,
          weight: Math.max(0, startProj.edge.length - startProj.s),
          dir: 1,
          virtual: 'start',
        },
      ];
    }
    const base = graph.adjacency.get(nid) || [];
    if (nid === endProj.edge.from) {
      return [...base, { to: END_ID, edgeId: endProj.edge.id, weight: endProj.s, dir: 1, virtual: 'end' }];
    }
    if (nid === endProj.edge.to) {
      return [
        ...base,
        {
          to: END_ID,
          edgeId: endProj.edge.id,
          weight: Math.max(0, endProj.edge.length - endProj.s),
          dir: -1,
          virtual: 'end',
        },
      ];
    }
    return base;
  };

  const posOf = (nid) => {
    if (nid === START_ID) return { x: startProj.x, y: startProj.y };
    if (nid === END_ID) return { x: endProj.x, y: endProj.y };
    const n = graph.nodeMap.get(nid);
    return n ? { x: n.x, y: n.y } : { x: 0, y: 0 };
  };

  const gScore = new Map([[START_ID, 0]]);
  const fScore = new Map([[START_ID, dist2D(startProj.x, startProj.y, endProj.x, endProj.y)]]);
  const cameFrom = new Map();
  const open = [START_ID];
  const openSet = new Set([START_ID]);
  const closed = new Set();

  let found = false;
  while (open.length > 0) {
    let bestIdx = 0;
    let bestF = fScore.get(open[0]) ?? Infinity;
    for (let i = 1; i < open.length; i++) {
      const f = fScore.get(open[i]) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        bestIdx = i;
      }
    }
    const cur = open.splice(bestIdx, 1)[0];
    openSet.delete(cur);
    if (cur === END_ID) {
      found = true;
      break;
    }
    closed.add(cur);

    for (const step of getNeighbors(cur)) {
      if (closed.has(step.to)) continue;
      const tentative = (gScore.get(cur) ?? Infinity) + step.weight;
      if (tentative < (gScore.get(step.to) ?? Infinity)) {
        cameFrom.set(step.to, { prev: cur, edgeId: step.edgeId, dir: step.dir, virtual: step.virtual });
        gScore.set(step.to, tentative);
        const p = posOf(step.to);
        fScore.set(step.to, tentative + dist2D(p.x, p.y, endProj.x, endProj.y));
        if (!openSet.has(step.to)) {
          open.push(step.to);
          openSet.add(step.to);
        }
      }
    }
  }

  if (!found) {
    const pts = [
      { x: fromWx, y: fromWy },
      { x: targetDoor.x, y: targetDoor.y },
    ];
    return {
      points: pts,
      totalLength: dist2D(fromWx, fromWy, targetDoor.x, targetDoor.y),
      targetDoor: { x: targetDoor.x, y: targetDoor.y },
      nodeIds: [],
      edgeIds: [],
    };
  }

  const chain = [];
  let cur = END_ID;
  while (cameFrom.has(cur)) {
    const rec = cameFrom.get(cur);
    chain.unshift({ from: rec.prev, to: cur, edgeId: rec.edgeId, dir: rec.dir, virtual: rec.virtual });
    cur = rec.prev;
  }

  const pts = [];
  const nodeIds = [];
  const edgeIds = [];
  appendUniquePts(pts, [{ x: fromWx, y: fromWy }]);

  for (const seg of chain) {
    const edge = graph.edgeMap.get(seg.edgeId);
    if (!edge) continue;
    edgeIds.push(edge.id);
    if (seg.to !== END_ID) nodeIds.push(seg.to);

    if (seg.virtual === 'start') {
      const targetS = seg.to === edge.from ? 0 : edge.length;
      appendUniquePts(pts, sliceEdgePolyline(edge, startProj.s, targetS));
    } else if (seg.virtual === 'end') {
      const startS = seg.from === edge.from ? 0 : edge.length;
      appendUniquePts(pts, sliceEdgePolyline(edge, startS, endProj.s));
    } else {
      const ep = seg.dir === 1 ? edge.points : [...edge.points].reverse();
      appendUniquePts(pts, ep);
    }
  }

  appendUniquePts(pts, [{ x: targetDoor.x, y: targetDoor.y }]);

  return {
    points: pts,
    totalLength: polylineLength(pts, false),
    targetDoor: { x: targetDoor.x, y: targetDoor.y },
    nodeIds,
    edgeIds,
  };
}

/**
 * Compute connected components count for graph diagnostics.
 */
export function getRoadGraphConnectivity(graph = getRoadGraph()) {
  const visited = new Set();
  const components = [];
  for (const node of graph.nodes) {
    if (visited.has(node.id)) continue;
    const comp = [];
    const stack = [node.id];
    visited.add(node.id);
    while (stack.length > 0) {
      const cur = stack.pop();
      comp.push(cur);
      for (const edge of graph.adjacency.get(cur) || []) {
        if (!visited.has(edge.to)) {
          visited.add(edge.to);
          stack.push(edge.to);
        }
      }
    }
    components.push(comp);
  }
  return {
    nodeCount: graph.nodes.length,
    edgeCount: graph.edges.length,
    laneCount: graph.directedLanes.length,
    turnSplineCount: graph.junctionTurnSplines.length,
    componentCount: components.length,
    components,
  };
}
