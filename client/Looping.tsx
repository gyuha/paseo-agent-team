import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { Animated, Platform, View, type StyleProp, type ViewStyle } from "react-native";

/** The endless animations; on native an Animated.Value runs each one, on web the browser does. */
export const LOOPS = {
  flow: { duration: 900, easing: "ease-in-out", direction: "normal" },
  glow: { duration: 700, easing: "ease-in-out", direction: "alternate" },
  packet: { duration: 1600, easing: "linear", direction: "normal" },
  pulse: { duration: 1800, easing: "linear", direction: "normal" },
} as const;

/** The look at a point of the loop (0 to 1). Every frame of one animation sets the same properties. */
export type LoopFrame = { at: number; opacity?: number; scale?: number; x?: number; y?: number };

type LoopingProps = {
  loop: keyof typeof LOOPS;
  /** The running value behind the loop; only native reads it. */
  value: Animated.Value;
  /** How far ahead of the loop this view is, as a part of one round. */
  shift?: number;
  frames: LoopFrame[];
  pointerEvents?: "none";
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

type WebElement = { animate(frames: object[], options: object): { startTime: number | null; cancel(): void } };

/** react-native-web's Animated re-renders the component on every frame, so on web the browser runs the loop instead. */
function WebLooping({ loop, shift = 0, frames, pointerEvents, style, children }: LoopingProps) {
  const ref = useRef<View>(null);
  const key = JSON.stringify(frames);
  useLayoutEffect(() => {
    const keyframes = (JSON.parse(key) as LoopFrame[]).map(({ at, opacity, scale, x, y }) => ({
      offset: at,
      ...(opacity === undefined ? {} : { opacity }),
      ...(scale === undefined && x === undefined && y === undefined ? {} : { transform: `translate(${x ?? 0}px, ${y ?? 0}px) scale(${scale ?? 1})` }),
    }));
    const animation = (ref.current as unknown as WebElement).animate(keyframes, { ...LOOPS[loop], iterations: Infinity, iterationStart: shift });
    // A shared start time keeps every view of a loop in step, whenever it was mounted.
    animation.startTime = 0;
    return () => animation.cancel();
  }, [loop, shift, key]);
  return <View ref={ref} pointerEvents={pointerEvents} style={style}>{children}</View>;
}

function NativeLooping({ value, shift = 0, frames, pointerEvents, style, children }: LoopingProps) {
  const phase = useMemo(() => (shift ? Animated.modulo(Animated.add(value, shift), 1) : value), [value, shift]);
  const track = (property: "opacity" | "scale" | "x" | "y") =>
    frames[0]![property] === undefined ? null : phase.interpolate({ inputRange: frames.map((frame) => frame.at), outputRange: frames.map((frame) => frame[property]!) });
  const opacity = track("opacity");
  const x = track("x");
  const y = track("y");
  const scale = track("scale");
  return (
    <Animated.View
      pointerEvents={pointerEvents}
      style={[style, opacity && { opacity }, { transform: [...(x ? [{ translateX: x }] : []), ...(y ? [{ translateY: y }] : []), ...(scale ? [{ scale }] : [])] }]}
    >
      {children}
    </Animated.View>
  );
}

/** A view that repeats `frames` for as long as it is mounted. */
export const Looping = Platform.OS === "web" ? WebLooping : NativeLooping;
