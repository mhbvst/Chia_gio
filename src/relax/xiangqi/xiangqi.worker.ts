import { findBestXiangqiMove, getSmartXiangqiHint } from './XiangqiAI';
import type { XiangqiAIDifficulty, XiangqiBoard, XiangqiColor } from './XiangqiTypes';

interface WorkerRequest {
  requestId: number;
  kind: 'ai_move' | 'hint';
  board: XiangqiBoard;
  color: XiangqiColor;
  difficulty?: XiangqiAIDifficulty;
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  if (!req || typeof req.requestId !== 'number') return;

  try {
    if (req.kind === 'hint') {
      const hint = getSmartXiangqiHint(req.board, req.color);
      self.postMessage({ requestId: req.requestId, ok: true, hint });
      return;
    }
    const result = findBestXiangqiMove(
      req.board,
      req.color,
      req.difficulty || 'medium'
    );
    self.postMessage({ requestId: req.requestId, ok: true, result });
  } catch (err) {
    self.postMessage({
      requestId: req.requestId,
      ok: false,
      error: err instanceof Error ? err.message : 'AI computation failed',
    });
  }
};
