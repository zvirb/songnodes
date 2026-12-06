import React, { useRef, useEffect, useCallback, useState } from 'react';
import { tokenHex } from '../lib/graphColours';
import * as PIXI from 'pixi.js';
import useStore from '../store/useStore';
import { GraphNode, GraphEdge } from '../types';

interface GraphMiniMapProps {
  mainGraphWidth: number;
  mainGraphHeight: number;
}

const MINI_MAP_SIZE = 200;
const NODE_MIN_RADIUS = 1;
const NODE_MAX_RADIUS = 3;
const EDGE_WIDTH = 0.5;
const VIEWPORT_UPDATE_DEBOUNCE_MS = 100;

export const GraphMiniMap: React.FC<GraphMiniMapProps> = ({ mainGraphWidth, mainGraphHeight }) => {
  const {
    graphData,
    viewState,
    simulationState,
  } = useStore();

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pixiAppRef = useRef<PIXI.Application | null>(null);
  const nodesContainerRef = useRef<PIXI.Container | null>(null);
  const edgesContainerRef = useRef<PIXI.Container | null>(null);
  const viewportRectRef = useRef<PIXI.Graphics | null>(null);

  const snapshotTextureRef = useRef<PIXI.RenderTexture | null>(null);
  const snapshotSpriteRef = useRef<PIXI.Sprite | null>(null);
  const isUsingSnapshotRef = useRef<boolean>(false);

  const lastViewportRef = useRef({ zoom: viewState.zoom, pan: { ...viewState.pan } });
  const viewportUpdateTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastDataHashRef = useRef<string>('');

  const isRenderingRef = useRef<boolean>(false);

  const calculateDataHash = useCallback(() => {
    return `${graphData.nodes.length}-${graphData.edges.length}`;
  }, [graphData.nodes.length, graphData.edges.length]);

  const calculateBoundsAndScale = useCallback(() => {
    if (graphData.nodes.length === 0) {
      return { minX: -100, maxX: 100, minY: -100, maxY: 100, scale: 1, offsetX: MINI_MAP_SIZE / 2, offsetY: MINI_MAP_SIZE / 2 };
    }

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

    graphData.nodes.forEach(node => {
      if (typeof node.x === 'number' && typeof node.y === 'number') {
        minX = Math.min(minX, node.x);
        maxX = Math.max(maxX, node.x);
        minY = Math.min(minY, node.y);
        maxY = Math.max(maxY, node.y);
      }
    });

    const graphWidth = maxX - minX;
    const graphHeight = maxY - minY;
    const scaleX = MINI_MAP_SIZE / (graphWidth + 200);
    const scaleY = MINI_MAP_SIZE / (graphHeight + 200);
    const scale = Math.min(scaleX, scaleY);
    const offsetX = MINI_MAP_SIZE / 2 - (minX + graphWidth / 2) * scale;
    const offsetY = MINI_MAP_SIZE / 2 - (minY + graphHeight / 2) * scale;

    return { minX, maxX, minY, maxY, scale, offsetX, offsetY };
  }, [graphData.nodes]);

  const renderGraphGeometry = useCallback(() => {
    if (!nodesContainerRef.current || !edgesContainerRef.current) return;

    const nodesContainer = nodesContainerRef.current;
    const edgesContainer = edgesContainerRef.current;

    nodesContainer.children.forEach(child => child.destroy({ children: true }));
    nodesContainer.removeChildren();
    edgesContainer.children.forEach(child => child.destroy({ children: true }));
    edgesContainer.removeChildren();

    const { scale, offsetX, offsetY } = calculateBoundsAndScale();

    graphData.edges.forEach(edge => {
      const sourceNode = graphData.nodes.find(n => n.id === edge.source);
      const targetNode = graphData.nodes.find(n => n.id === edge.target);

      if (sourceNode && targetNode &&
          typeof sourceNode.x === 'number' && typeof sourceNode.y === 'number' &&
          typeof targetNode.x === 'number' && typeof targetNode.y === 'number') {
        const line = new PIXI.Graphics();
        line.setStrokeStyle({ width: EDGE_WIDTH, color: tokenHex('fg-3'), alpha: 0.5 });
        line.moveTo(sourceNode.x * scale + offsetX, sourceNode.y * scale + offsetY);
        line.lineTo(targetNode.x * scale + offsetX, targetNode.y * scale + offsetY);
        line.stroke();
        edgesContainer.addChild(line);
      }
    });

    graphData.nodes.forEach(node => {
      if (typeof node.x === 'number' && typeof node.y === 'number') {
        const circle = new PIXI.Graphics();
        const radius = Math.max(NODE_MIN_RADIUS, Math.min(NODE_MAX_RADIUS, (node.degree || 1) * 0.2));
        circle.circle(0, 0, radius);
        circle.fill(tokenHex('fg-2'));
        circle.position.set(node.x * scale + offsetX, node.y * scale + offsetY);
        nodesContainer.addChild(circle);
      }
    });
  }, [graphData, calculateBoundsAndScale]);

  const renderViewportRect = useCallback(() => {
    if (!viewportRectRef.current) return;

    const viewportRect = viewportRectRef.current;
    viewportRect.clear();

    const { scale, offsetX, offsetY } = calculateBoundsAndScale();

    const worldViewWidth = mainGraphWidth / viewState.zoom;
    const worldViewHeight = mainGraphHeight / viewState.zoom;
    const worldViewX = (-viewState.pan.x - mainGraphWidth / 2) / viewState.zoom;
    const worldViewY = (-viewState.pan.y - mainGraphHeight / 2) / viewState.zoom;

    const miniMapViewportX = worldViewX * scale + offsetX;
    const miniMapViewportY = worldViewY * scale + offsetY;
    const miniMapViewportWidth = worldViewWidth * scale;
    const miniMapViewportHeight = worldViewHeight * scale;

    viewportRect.setStrokeStyle({ width: 2, color: tokenHex('brand'), alpha: 0.9 });
    viewportRect.rect(miniMapViewportX, miniMapViewportY, miniMapViewportWidth, miniMapViewportHeight);
    viewportRect.stroke();
  }, [viewState, mainGraphWidth, mainGraphHeight, calculateBoundsAndScale]);

  const captureSnapshot = useCallback(() => {
    if (!pixiAppRef.current || !nodesContainerRef.current || !edgesContainerRef.current) return;

    console.log('Minimap: Capturing static snapshot (simulation settled)');

    renderGraphGeometry();

    const tempContainer = new PIXI.Container();
    tempContainer.addChild(edgesContainerRef.current);
    tempContainer.addChild(nodesContainerRef.current);

    if (!snapshotTextureRef.current) {
      snapshotTextureRef.current = PIXI.RenderTexture.create({
        width: MINI_MAP_SIZE,
        height: MINI_MAP_SIZE,
      });
    }

    pixiAppRef.current.renderer.render({
      container: tempContainer,
      target: snapshotTextureRef.current,
    });

    if (!snapshotSpriteRef.current) {
      snapshotSpriteRef.current = new PIXI.Sprite(snapshotTextureRef.current);
      snapshotSpriteRef.current.eventMode = 'none';
      pixiAppRef.current.stage.addChildAt(snapshotSpriteRef.current, 0);
    } else {
      snapshotSpriteRef.current.texture = snapshotTextureRef.current;
    }

    nodesContainerRef.current.visible = false;
    edgesContainerRef.current.visible = false;
    snapshotSpriteRef.current.visible = true;
    isUsingSnapshotRef.current = true;

    console.log('Minimap: Static snapshot active - continuous rendering stopped');
  }, [renderGraphGeometry]);

  const useDynamicRendering = useCallback(() => {
    if (!nodesContainerRef.current || !edgesContainerRef.current) return;

    console.log('Minimap: Switching to dynamic rendering (simulation active)');

    if (snapshotSpriteRef.current) {
      snapshotSpriteRef.current.visible = false;
    }
    nodesContainerRef.current.visible = true;
    edgesContainerRef.current.visible = true;
    isUsingSnapshotRef.current = false;
  }, []);

  const renderMiniMap = useCallback(() => {
    if (isRenderingRef.current) return;
    isRenderingRef.current = true;

    try {
      if (!pixiAppRef.current || !nodesContainerRef.current || !edgesContainerRef.current || !viewportRectRef.current) {
        return;
      }

      if (isUsingSnapshotRef.current) {
        renderViewportRect();
      } else {
        renderGraphGeometry();
        renderViewportRect();
      }
    } finally {
      isRenderingRef.current = false;
    }
  }, [renderGraphGeometry, renderViewportRect]);

  const initializeMiniMap = useCallback(async (isDisposed: () => boolean) => {
    const canvas = canvasRef.current;
    if (!canvas || pixiAppRef.current) return;

    const app = new PIXI.Application();
    await app.init({
      canvas,
      width: MINI_MAP_SIZE,
      height: MINI_MAP_SIZE,
      backgroundColor: tokenHex('sunk'),
      antialias: true,
      autoDensity: true,
      resolution: window.devicePixelRatio || 1,
      eventMode: 'passive', // See ADR-090: disable PIXI event system on minimap so pointer events pass through
    });

    if (isDisposed()) {
      app.destroy(true, { children: true, texture: true });
      return;
    }

    pixiAppRef.current = app;

    const nodesContainer = new PIXI.Container();
    const edgesContainer = new PIXI.Container();
    const viewportRect = new PIXI.Graphics();

    app.stage.addChild(edgesContainer);
    app.stage.addChild(nodesContainer);
    app.stage.addChild(viewportRect);

    app.stage.eventMode = 'none';
    nodesContainer.eventMode = 'none';
    edgesContainer.eventMode = 'none';
    viewportRect.eventMode = 'none';

    nodesContainerRef.current = nodesContainer;
    edgesContainerRef.current = edgesContainer;
    viewportRectRef.current = viewportRect;

    console.log('Minimap: Initialized with snapshot optimization');
  }, []);

  useEffect(() => {
    let isDisposed = false;
    void initializeMiniMap(() => isDisposed);

    return () => {
      isDisposed = true;

      if (snapshotTextureRef.current) {
        snapshotTextureRef.current.destroy(true);
        snapshotTextureRef.current = null;
      }
      if (snapshotSpriteRef.current) {
        snapshotSpriteRef.current.destroy({ children: true, texture: false });
        snapshotSpriteRef.current = null;
      }
      if (pixiAppRef.current) {
        pixiAppRef.current.destroy(true, { children: true, texture: true });
        pixiAppRef.current = null;
      }
    };
  }, [initializeMiniMap]);

  useEffect(() => {
    if (!pixiAppRef.current) return;

    // See ADR-090: force static snapshot after 10s even if simulation alpha stays active
    const forceSnapshotTimer = setTimeout(() => {
      if (!isUsingSnapshotRef.current && simulationState.alpha < 0.1) {
        console.log('Minimap: Forcing snapshot after 10s timeout');
        captureSnapshot();
      }
    }, 10000);

    if (simulationState.isSettled || simulationState.alpha < 0.05) {
      captureSnapshot();
    } else {
      useDynamicRendering();
    }

    return () => {
      clearTimeout(forceSnapshotTimer);
    };
  }, [simulationState.isSettled, simulationState.alpha, captureSnapshot, useDynamicRendering]);

  useEffect(() => {
    const currentHash = calculateDataHash();

    if (currentHash !== lastDataHashRef.current) {
      console.log('Minimap: Data changed, invalidating snapshot');
      lastDataHashRef.current = currentHash;

      useDynamicRendering();

      if (!isUsingSnapshotRef.current) {
        renderMiniMap();
      }
    }
  }, [calculateDataHash, useDynamicRendering, renderMiniMap]);

  useEffect(() => {
    const hasViewportChanged =
      lastViewportRef.current.zoom !== viewState.zoom ||
      lastViewportRef.current.pan.x !== viewState.pan.x ||
      lastViewportRef.current.pan.y !== viewState.pan.y;

    if (!hasViewportChanged) return;

    if (viewportUpdateTimerRef.current) {
      clearTimeout(viewportUpdateTimerRef.current);
    }

    viewportUpdateTimerRef.current = setTimeout(() => {
      lastViewportRef.current = { zoom: viewState.zoom, pan: { ...viewState.pan } };

      renderViewportRect();
    }, VIEWPORT_UPDATE_DEBOUNCE_MS);

    return () => {
      if (viewportUpdateTimerRef.current) {
        clearTimeout(viewportUpdateTimerRef.current);
      }
    };
  }, [viewState.zoom, viewState.pan, renderViewportRect]);

  useEffect(() => {
    const app = pixiAppRef.current;
    if (!app || !app.ticker) return;

    // See ADR-090: skip minimap ticker updates for large graphs to avoid slowdowns
    const totalElements = graphData.nodes.length + graphData.edges.length;
    if (totalElements > 5000) {
      console.warn('Minimap: Disabled for large graph (' + totalElements + ' elements) - would impact performance');
      return;
    }

    if (!simulationState.isSettled) {
      app.ticker.add(renderMiniMap);

      return () => {
        if (app && app.ticker) {
          app.ticker.remove(renderMiniMap);
        }
      };
    }
  }, [renderMiniMap, simulationState.isSettled, graphData.nodes.length, graphData.edges.length]);

  // See ADR-090: omit minimap DOM/canvas rendering for large graphs
  const totalElements = graphData.nodes.length + graphData.edges.length;
  if (totalElements > 5000) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      style={{
        position: 'absolute',
        bottom: 'var(--space-5)',
        right: 'var(--space-5)',
        backgroundColor: 'var(--surface-1)',
        padding: 'var(--space-3)',
        borderRadius: 'var(--radius-control)',
        boxShadow: 'var(--shadow-2)',
        zIndex: 'var(--z-drawer)',
        border: '1px solid var(--line)',
        pointerEvents: 'auto'
      }}
    >
      <h4 style={{
        color: 'var(--fg)',
        fontSize: '0.75rem',
        marginBottom: 'var(--space-2)',
        fontWeight: 600,
        textTransform: 'uppercase',
        letterSpacing: '0.05em'
      }}>
        Mini-map
        {simulationState.isSettled && (
          <span style={{
            marginLeft: 'var(--space-1)',
            fontSize: '0.6875rem',
            color: 'var(--brand)',
            opacity: 0.7
          }}>
            [Cached]
          </span>
        )}
      </h4>
      <canvas
        ref={canvasRef}
        width={MINI_MAP_SIZE}
        height={MINI_MAP_SIZE}
        style={{
          border: '1px solid var(--line-strong)',
          borderRadius: 'var(--radius-chip)',
          display: 'block',
          cursor: 'default'
        }}
      />
      <p style={{
        fontSize: '0.6875rem',
        color: 'var(--fg-2)',
        marginTop: 'var(--space-1.5, 6px)',
        textAlign: 'center'
      }}>
        {simulationState.isSettled ? 'Static View' : `Dynamic (α: ${simulationState.alpha.toFixed(3)})`}
      </p>
    </div>
  );
};

export default GraphMiniMap;
