/**
 * Builds the graph's packed spatial index off the main thread (GX8) and transfers the finished buffer
 * back with postMessage(buffer, [buffer]), so no copy is made. Started by buildIndexOffThread in
 * lib/packedSpatialIndex.ts.
 */
import { handleBuildRequest, type BuildIndexRequest } from '../lib/packedSpatialIndex';

interface WorkerScope {
  onmessage: ((event: MessageEvent<BuildIndexRequest>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
}

const scope = self as unknown as WorkerScope;

scope.onmessage = (event) => {
  const { reply, transfer } = handleBuildRequest(event.data);
  scope.postMessage(reply, transfer);
};
