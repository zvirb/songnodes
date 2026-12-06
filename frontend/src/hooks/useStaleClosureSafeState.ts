import { useState, useRef, useCallback, Dispatch, SetStateAction, MutableRefObject } from 'react';

export function useStaleClosureSafeState<T>(
  initialValue: T | (() => T)
): [T, MutableRefObject<T>, Dispatch<SetStateAction<T>>] {
  const [state, setState] = useState<T>(initialValue);

  const stateRef = useRef<T>(
    typeof initialValue === 'function'
      ? (initialValue as () => T)()
      : initialValue
  );

  const setStateAndRef = useCallback<Dispatch<SetStateAction<T>>>((newValue) => {
    setState(prevState => {
      const nextState = typeof newValue === 'function'
        ? (newValue as (prev: T) => T)(prevState)
        : newValue;

      // See ADR-062: update ref synchronously before render to prevent stale closures
      stateRef.current = nextState;

      return nextState;
    });
  }, []);

  return [state, stateRef, setStateAndRef];
}

export function useStaleClosureSafeStateObject<T>(
  initialValue: T | (() => T)
) {
  const [value, ref, set] = useStaleClosureSafeState(initialValue);

  return {
    value,
    ref,
    set,
    current: () => ref.current
  };
}

export function useStaleClosureSafeBoolean(initialValue: boolean = false) {
  const [value, ref, set] = useStaleClosureSafeState(initialValue);

  const toggle = useCallback(() => {
    set(prev => !prev);
  }, [set]);

  return {
    value,
    ref,
    set,
    toggle,
    setTrue: useCallback(() => set(true), [set]),
    setFalse: useCallback(() => set(false), [set])
  };
}

export function useStaleClosureSafeCounter(
  initialValue: number = 0,
  options?: { min?: number; max?: number; step?: number }
) {
  const [value, ref, set] = useStaleClosureSafeState(initialValue);
  const { min = -Infinity, max = Infinity, step = 1 } = options || {};

  const increment = useCallback(() => {
    set(prev => Math.min(prev + step, max));
  }, [set, step, max]);

  const decrement = useCallback(() => {
    set(prev => Math.max(prev - step, min));
  }, [set, step, min]);

  const reset = useCallback(() => {
    set(initialValue);
  }, [set, initialValue]);

  return {
    value,
    ref,
    set,
    increment,
    decrement,
    reset,
    max,
    min
  };
}