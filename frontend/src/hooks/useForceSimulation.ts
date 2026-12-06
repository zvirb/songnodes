import { useRef, useCallback, useEffect } from 'react';
import * as d3 from 'd3-force';
import { GraphNode, GraphEdge } from '../types';
import { useStore } from '../store/useStore';
import {
  calculateMusicBasedDistance,
  getLinkStrengthMultiplier,
  getNodeBPM,
  getNodeGenre,
  getNodeDegree,
  getBPMRadialPosition,
  isSameGenreCluster,
} from '../utils/harmonicCompatibility';

export const useForceSimulation = () => {
  const simulationRef = useRef<d3.Simulation<GraphNode, GraphEdge> | null>(null);
  const updateNodePositions = useStore(state => state.graph.updateNodePositions);

  const startSimulation = useCallback(
    (nodes: GraphNode[], edges: GraphEdge[]) => {
      if (simulationRef.current) {
        simulationRef.current.on('tick', null);
        simulationRef.current.stop();
      }

      const bpms = nodes.map(n => getNodeBPM(n)).filter((bpm): bpm is number => bpm !== null);
      const minBPM = bpms.length > 0 ? Math.min(...bpms) : 60;
      const maxBPM = bpms.length > 0 ? Math.max(...bpms) : 180;

      const nodeMap = new Map(nodes.map(n => [n.id, n]));

      const simulation = d3.forceSimulation<GraphNode>(nodes)
        .force('link', d3.forceLink<GraphNode, GraphEdge>(edges)
          .id(d => d.id)
          .distance(d => {
            const sourceNode = nodeMap.get(typeof d.source === 'object' ? (d.source as any).id : d.source);
            const targetNode = nodeMap.get(typeof d.target === 'object' ? (d.target as any).id : d.target);

            if (sourceNode && targetNode) {
              return calculateMusicBasedDistance(sourceNode, targetNode, d, 120);
            }

            return 120 + (d.distance || 1) * 40;
          })
          .strength(d => {
            const baseStrength = getLinkStrengthMultiplier(d);
            const weightMultiplier = Math.min(1.0, (d.weight || 1) / 10);
            return baseStrength * weightMultiplier;
          })
        )
        .force('charge', d3.forceManyBody()
          .strength((d: any) => {
            const degree = getNodeDegree(d);
            return -400 - degree * 30;
          })
          .distanceMax(600)
        )
        .force('radial', d3.forceRadial<GraphNode>(
          (d: any) => {
            const bpm = getNodeBPM(d);
            const radialPosition = getBPMRadialPosition(bpm, minBPM, maxBPM);
            return 100 + radialPosition * 400;
          },
          0,
          0
        ).strength(0.15))
        .force('cluster', d3.forceManyBody<GraphNode>()
          .strength((d1: any, d2: any) => {
            const genre1 = getNodeGenre(d1);
            const genre2 = getNodeGenre(d2);

            if (isSameGenreCluster(genre1, genre2)) {
              return 50;
            }

            return 0;
          })
          .distanceMax(300)
        )
        .force('center', d3.forceCenter(0, 0).strength(0.03))
        .force('collision', d3.forceCollide()
          .radius((d: any) => {
            const degree = getNodeDegree(d);
            return 25 + Math.sqrt(degree) * 5;
          })
          .strength(0.9)
        )
        .alphaDecay(0.0228)
        .velocityDecay(0.4);

      simulation.on('tick', () => {
        const positions: Array<{ id: string; x: number; y: number }> = [];

        nodes.forEach(node => {
          const maxX = 1000;
          const maxY = 1000;
          node.x = Math.max(-maxX, Math.min(maxX, node.x || 0));
          node.y = Math.max(-maxY, Math.min(maxY, node.y || 0));

          positions.push({ id: node.id, x: node.x, y: node.y });
        });

        updateNodePositions(positions);
      });

      simulationRef.current = simulation;
    },
    [updateNodePositions]
  );

  const stopSimulation = useCallback(() => {
    if (simulationRef.current) {
      simulationRef.current.on('tick', null);
      simulationRef.current.stop();
      simulationRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopSimulation();
    };
  }, [stopSimulation]);

  return { startSimulation, stopSimulation };
};