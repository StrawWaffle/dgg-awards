import { type ImgHTMLAttributes, type ReactNode, useEffect, useRef, useState } from "react";

type Props = ImgHTMLAttributes<HTMLImageElement> & { src: string; fallback?: ReactNode };

/**
 * A picture that tries again when it fails to load (1, 3 and 9 s later),
 * then shows `fallback` (by default nothing, as for a nominee without one),
 * so a hiccup on R2 or the tunnel doesn't leave a broken image on stream.
 */
export function RetryImg(props: Props) {
  // A new address starts over.
  return <Tries key={props.src} {...props} />;
}

const TRIES = 3;

function Tries({ src, fallback = null, ...rest }: Props) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (failed) return <>{fallback}</>;
  // data: and blob: addresses can't take a query; they won't load better a second time anyway.
  const again = attempt > 0 && /^(https?:|\/)/.test(src);
  const url = again ? `${src}${src.includes("?") ? "&" : "?"}retry=${attempt}` : src;
  const onError = () => {
    if (attempt >= TRIES || !/^(https?:|\/)/.test(src)) return setFailed(true);
    timer.current = setTimeout(() => setAttempt((a) => a + 1), 1000 * 3 ** attempt);
  };
  return <img {...rest} src={url} onError={onError} />;
}
