// See ADR-034: reference-only example, do not import in production code

import React, { useRef, useEffect, useState, useCallback } from 'react';
import { useGraphInteraction } from '../hooks/useGraphInteraction';
import { SpatialIndex } from '../utils/spatialIndex';
import { runComprehensiveBenchmark, printBenchmarkResults } from '../utils/spatialIndexBenchmark';
import { GraphNode, Point, Bounds } from '../types';

export function BasicHoverExample() {
  const graphInteraction = useGraphInteraction({
    useSpatialIndex: true,
    hoverRadius: 20,
  });

  const handleMouseMove = useCallback((event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const point: Point = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };

    const hoveredNode = graphInteraction.findNodeAtPoint(point, 20);

    if (hoveredNode) {
      console.log('Hovering over:', hoveredNode.label);
      graphInteraction.handleNodeHover(hoveredNode, true);
    }
  }, [graphInteraction]);

  return (
    <canvas
      width={800}
      height={600}
      onMouseMove={handleMouseMove}
      style={{ cursor: 'pointer' }}
    />
  );
}

export function BoxSelectionExample() {
  const graphInteraction = useGraphInteraction({
    useSpatialIndex: true,
    enableBoxSelect: true,
  });

  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<Point | null>(null);
  const [selectionBox, setSelectionBox] = useState<Bounds | null>(null);

  const handleMouseDown = useCallback((event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const point: Point = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };

    setIsDragging(true);
    setDragStart(point);
    setSelectionBox(null);
  }, []);

  const handleMouseMove = useCallback((event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDragging || !dragStart) return;

    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const currentPoint: Point = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };

    const bounds: Bounds = {
      x: Math.min(dragStart.x, currentPoint.x),
      y: Math.min(dragStart.y, currentPoint.y),
      width: Math.abs(currentPoint.x - dragStart.x),
      height: Math.abs(currentPoint.y - dragStart.y),
    };

    setSelectionBox(bounds);

    const nodesInBox = graphInteraction.findNodesInRectangle(bounds);
    console.log(`Selecting ${nodesInBox.length} nodes`);
  }, [isDragging, dragStart, graphInteraction]);

  const handleMouseUp = useCallback(() => {
    if (selectionBox) {
      graphInteraction.handleBoxSelect(selectionBox);
      console.log('Selection complete');
    }

    setIsDragging(false);
    setDragStart(null);
    setSelectionBox(null);
  }, [selectionBox, graphInteraction]);

  return (
    <div>
      <canvas
        width={800}
        height={600}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        style={{ cursor: isDragging ? 'crosshair' : 'default' }}
      />
      {selectionBox && (
        <div
          style={{
            position: 'absolute',
            left: selectionBox.x,
            top: selectionBox.y,
            width: selectionBox.width,
            height: selectionBox.height,
            border: 'var(--space-0.5) dashed var(--brand)',
            backgroundColor: 'var(--surface-2)',
            zIndex: 'var(--z-above, 10)',
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  );
}

export function RadiusDiscoveryExample() {
  const graphInteraction = useGraphInteraction({ useSpatialIndex: true });
  const [centerNode, setCenterNode] = useState<GraphNode | null>(null);
  const [nearbyNodes, setNearbyNodes] = useState<GraphNode[]>([]);

  const discoverNearbyNodes = useCallback((node: GraphNode, radius: number = 100) => {
    if (typeof node.x !== 'number' || typeof node.y !== 'number') return;

    const nearby = graphInteraction.findNodesInRadius(
      { x: node.x, y: node.y },
      radius
    );

    const filtered = nearby.filter(n => n.id !== node.id);

    setCenterNode(node);
    setNearbyNodes(filtered);
    console.log(`Found ${filtered.length} nodes within radius ${radius} of ${node.label}`);
  }, [graphInteraction]);

  return (
    <div>
      <h3>Nearby Nodes Discovery</h3>
      {centerNode && (
        <div>
          <p>Center: {centerNode.label}</p>
          <p>Nearby nodes ({nearbyNodes.length}):</p>
          <ul>
            {nearbyNodes.map(node => (
              <li key={node.id}>{node.label}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function PerformanceMonitorExample() {
  const graphInteraction = useGraphInteraction({ useSpatialIndex: true });
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      const currentStats = graphInteraction.getSpatialIndexStats();
      setStats(currentStats);
    }, 1000);

    return () => clearInterval(interval);
  }, [graphInteraction]);

  if (!stats) {
    return <div>Loading performance stats...</div>;
  }

  return (
    <div className="sn-card" style={{ padding: 'var(--space-5)' }}>
      <h3>Spatial Index Performance</h3>

      <div style={{ marginBottom: 'var(--space-3)' }}>
        <strong>Nodes in Index:</strong> {stats.nodeCount}
      </div>

      <div style={{ marginBottom: 'var(--space-3)' }}>
        <strong>Total Queries:</strong> {stats.totalQueries}
      </div>

      <div style={{ marginBottom: 'var(--space-3)' }}>
        <strong>Average Query Time:</strong> {stats.avgQueryDuration.toFixed(3)}ms
      </div>

      <h4>Query Breakdown:</h4>
      <table className="sn-table" style={{ width: '100%' }}>
        <thead>
          <tr>
            <th>Type</th>
            <th>Avg Duration (ms)</th>
            <th>Count</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(stats.metricsByType).map(([type, metrics]: [string, any]) => (
            <tr key={type}>
              <td>{type}</td>
              <td>
                {metrics.avgDuration.toFixed(3)}
              </td>
              <td>{metrics.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ManualIndexManagementExample() {
  const graphInteraction = useGraphInteraction({ useSpatialIndex: true });
  const spatialIndexRef = useRef(new SpatialIndex());

  const buildIndex = useCallback((nodes: GraphNode[]) => {
    const startTime = performance.now();
    spatialIndexRef.current.buildIndex(nodes);
    const duration = performance.now() - startTime;

    console.log(`Index built in ${duration.toFixed(2)}ms for ${nodes.length} nodes`);
  }, []);

  const handleNodeDrag = useCallback((nodeId: string, x: number, y: number) => {
    graphInteraction.handleDrag(nodeId, x, y);

    spatialIndexRef.current.updateNode(nodeId, x, y);
  }, [graphInteraction]);

  const handleLayoutComplete = useCallback((updates: Array<{id: string; x: number; y: number}>) => {
    spatialIndexRef.current.updateNodes(updates);
    console.log(`Updated ${updates.length} nodes in spatial index`);
  }, []);

  const handleGraphReset = useCallback(() => {
    graphInteraction.rebuildSpatialIndex();
    console.log('Spatial index rebuilt');
  }, [graphInteraction]);

  return (
    <div>
      <h3>Manual Index Management</h3>
      <button onClick={() => buildIndex([])}>Build Index</button>
      <button onClick={handleGraphReset}>Rebuild Index</button>
    </div>
  );
}

export function BenchmarkExample() {
  const [benchmarkResults, setBenchmarkResults] = useState<any>(null);
  const [isRunning, setIsRunning] = useState(false);

  const runBenchmark = useCallback(async () => {
    setIsRunning(true);
    console.log('Starting comprehensive benchmark...');

    const results = runComprehensiveBenchmark(
      [50, 100, 200, 500, 1000, 2000],
      50
    );

    printBenchmarkResults(results);

    setBenchmarkResults(results);
    setIsRunning(false);
    console.log('Benchmark complete!');
  }, []);

  return (
    <div style={{ padding: 'var(--space-5)' }}>
      <h3>Spatial Index Benchmark</h3>

      <button onClick={runBenchmark} disabled={isRunning}>
        {isRunning ? 'Running...' : 'Run Benchmark'}
      </button>

      {benchmarkResults && (
        <div style={{ marginTop: 'var(--space-5)' }}>
          <h4>Summary</h4>
          <p>Average Point Query Speedup: {benchmarkResults.summary.avgSpeedupPoint.toFixed(2)}x</p>
          <p>Average Radius Query Speedup: {benchmarkResults.summary.avgSpeedupRadius.toFixed(2)}x</p>
          <p>Average Rectangle Query Speedup: {benchmarkResults.summary.avgSpeedupRectangle.toFixed(2)}x</p>
          <p>Recommended Minimum Nodes: {benchmarkResults.summary.recommendedMinNodes}</p>

          <h4>Detailed Results</h4>
          <table className="sn-table" style={{ width: '100%', marginTop: 'var(--space-3)' }}>
            <thead>
              <tr>
                <th>Nodes</th>
                <th>Build (ms)</th>
                <th>Point Speedup</th>
                <th>Radius Speedup</th>
                <th>Rectangle Speedup</th>
              </tr>
            </thead>
            <tbody>
              {benchmarkResults.nodeCounts.map((count: number, i: number) => (
                <tr key={count}>
                  <td>{count}</td>
                  <td>
                    {benchmarkResults.buildIndexTimes[i].duration.toFixed(2)}
                  </td>
                  <td>
                    {benchmarkResults.pointQuery[i].speedup.toFixed(1)}x
                  </td>
                  <td>
                    {benchmarkResults.radiusQuery[i].speedup.toFixed(1)}x
                  </td>
                  <td>
                    {benchmarkResults.rectangleQuery[i].speedup.toFixed(1)}x
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdaptivePerformanceModeExample() {
  const [nodeCount, setNodeCount] = useState(100);

  const useSpatialIndex = nodeCount >= 100;

  const graphInteraction = useGraphInteraction({
    useSpatialIndex,
    hoverRadius: useSpatialIndex ? 15 : 25,
  });

  return (
    <div>
      <h3>Adaptive Performance Mode</h3>
      <p>Node Count: {nodeCount}</p>
      <p>Using Spatial Index: {useSpatialIndex ? 'Yes' : 'No (linear search)'}</p>
      <p>Hover Radius: {useSpatialIndex ? 15 : 25}</p>

      <input
        type="range"
        min={10}
        max={2000}
        value={nodeCount}
        onChange={(e) => setNodeCount(parseInt(e.target.value))}
      />

      <div style={{ marginTop: 'var(--space-3)', color: useSpatialIndex ? 'var(--status-ok)' : 'var(--status-warn)' }}>
        {useSpatialIndex
          ? 'Spatial indexing enabled for optimal performance'
          : 'Linear search (acceptable for small graphs)'}
      </div>
    </div>
  );
}

export function KNearestNeighborsExample() {
  const spatialIndex = useRef(new SpatialIndex());
  const [neighbors, setNeighbors] = useState<GraphNode[]>([]);

  const findNearestNeighbors = useCallback((point: Point, k: number = 5) => {
    const nearest = spatialIndex.current.findKNearestNeighbors(point, k);
    setNeighbors(nearest);
    console.log(`Found ${nearest.length} nearest neighbors`);
  }, []);

  return (
    <div>
      <h3>K-Nearest Neighbors</h3>
      <p>Click on the canvas to find the 5 nearest nodes</p>

      <canvas
        width={800}
        height={600}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          findNearestNeighbors({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
          }, 5);
        }}
      />

      <div>
        <h4>Nearest Neighbors:</h4>
        <ul>
          {neighbors.map(node => (
            <li key={node.id}>{node.label}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
