import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

// Words ek ek letter type hote hain, phir mit kar agla word aata hai
export default function Typewriter({ words, typeSpeed = 75, deleteSpeed = 40, pause = 1600, className }) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [text, setText] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (reduce) return;
    const word = words[index % words.length];
    let delay = deleting ? deleteSpeed : typeSpeed;
    if (!deleting && text === word) delay = pause;

    const id = setTimeout(() => {
      if (!deleting && text === word) setDeleting(true);
      else if (deleting && text === "") {
        setDeleting(false);
        setIndex((i) => (i + 1) % words.length);
      } else setText(word.slice(0, text.length + (deleting ? -1 : 1)));
    }, delay);
    return () => clearTimeout(id);
  }, [text, deleting, index, words, typeSpeed, deleteSpeed, pause, reduce]);

  // Reduced motion: seedha pehla word, koi typing nahi
  const shown = reduce ? words[0] : text;

  return (
    <span className={className}>
      {/* Screen reader ko poora jumla ek dafa milta hai, har letter nahi */}
      <span className="sr-only">{words[0]}</span>
      <span aria-hidden="true">
        {shown}
        <span className="caret ml-0.5 inline-block w-[3px] translate-y-[0.08em] bg-brand-500" style={{ height: "0.9em" }} />
      </span>
    </span>
  );
}
