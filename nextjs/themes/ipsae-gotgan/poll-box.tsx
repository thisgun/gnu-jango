import { useEffect, useState } from "react";
import { G5Link as Link } from "@/components/ui/g5-link";
import type { Poll } from "@/lib/types";
import { votePoll } from "@/services/polls";

export function PollBox({ initialPoll }: { initialPoll: Poll }) {
  const [poll, setPoll] = useState(initialPoll);
  const [selected, setSelected] = useState<number | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setPoll(initialPoll), [initialPoll]);

  async function vote() {
    if (selected === null) return setError("투표할 항목을 골라 주세요.");
    setIsPending(true);
    setError("");
    try {
      setPoll(await votePoll(poll.po_id, selected));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "투표를 처리하지 못했어요.");
    } finally {
      setIsPending(false);
    }
  }

  const isResult = poll.has_voted || !poll.can_vote;
  return (
    <section className="gt-panel gt-poll" aria-labelledby="gt-poll">
      <header className="gt-head"><h2 id="gt-poll">설문조사</h2><Link href={`/polls?po_id=${poll.po_id}`}>결과보기</Link></header>
      <p id="gt-poll-q" className="gt-poll__q">{poll.po_subject}</p>
      <ul role={isResult ? undefined : "radiogroup"} aria-labelledby="gt-poll-q">
        {poll.options.map((option) => (
          <li key={option.num} role={isResult ? undefined : "none"}>
            {isResult ? (
              <div className="gt-poll__result">
                <span>{option.content}</span><span>{option.count}표</span>
                <progress max={100} value={option.rate} aria-label={`${option.content} ${option.rate}%`} />
              </div>
            ) : (
              <label className="gt-check">
                <input
                  type="radio"
                  name="gt-poll"
                  checked={selected === option.num}
                  onChange={() => {
                    setSelected(option.num);
                    setError("");
                  }}
                />
                {option.content}
              </label>
            )}
          </li>
        ))}
      </ul>
      {error ? <p className="gt-poll__error" role="alert">{error}</p> : null}
      {isResult ? null : <button type="button" className="gt-btn" disabled={isPending} onClick={() => void vote()}>{isPending ? "처리 중" : "투표하기"}</button>}
    </section>
  );
}
