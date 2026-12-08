import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { ReadingControls } from "../ReadingControls";
import { useLessonStore } from "../../useLessonStore";
import { tutorStartsSpeaking } from "@/utils/speaker";
import { ListenError, LISTEN_MESSAGES, problemFor } from "../../reading/passageAudio";
import type { AudioDeps } from "../../reading/useSegmentAudio";
import type { ReadAloudDeps, SocketLike } from "../../reading/readAloud";

class FakeAudio {
  src = "";
  currentTime = 0;
  paused = true;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  static refuse = false;
  play = vi.fn(async () => {
    if (FakeAudio.refuse) throw new Error("NotAllowedError");
    this.paused = false;
  });
  pause = vi.fn(() => {
    this.paused = true;
  });
}

let audios: FakeAudio[];
let fetchAudio: ReturnType<typeof vi.fn>;
let revoked: string[];

function audioDeps(): AudioDeps {
  return {
    fetchAudio: fetchAudio as unknown as AudioDeps["fetchAudio"],
    createAudio: () => {
      const a = new FakeAudio();
      audios.push(a);
      return a as unknown as HTMLAudioElement;
    },
    objectUrl: () => "blob:synthetic",
    revokeUrl: (url) => revoked.push(url),
  };
}

const TEXT = "SYNTHETIC one. SYNTHETIC two. SYNTHETIC three. SYNTHETIC four.";
const captureOff = () => false;

function show(overrides: Partial<React.ComponentProps<typeof ReadingControls>> = {}) {
  return render(
    <ReadingControls instanceId="inst-1" passageId="p-1" segment={1} text={TEXT} audio={audioDeps()} canCapture={captureOff} {...overrides} />,
  );
}

beforeEach(() => {
  audios = [];
  revoked = [];
  FakeAudio.refuse = false;
  fetchAudio = vi.fn(async () => new Blob(["x"], { type: "audio/wav" }));
});

describe("listening", () => {
  it("plays the part, pauses it, stops it and plays it again, asking the server for the audio once", async () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Listen" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Pause listening" })).toBeInTheDocument());
    expect(fetchAudio).toHaveBeenCalledWith("inst-1", "p-1", 1);
    expect(audios[0].src).toBe("blob:synthetic");

    fireEvent.click(screen.getByRole("button", { name: "Pause listening" }));
    expect(audios[0].pause).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Keep listening" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Listen again from the start" }));
    await waitFor(() => expect(audios[0].play).toHaveBeenCalledTimes(2));
    expect(fetchAudio).toHaveBeenCalledTimes(1);
    expect(audios).toHaveLength(1);

    fireEvent.click(await screen.findByRole("button", { name: "Stop listening" }));
    expect(audios[0].currentTime).toBe(0);
    expect(screen.getByRole("button", { name: "Listen" })).toBeInTheDocument();
    // Nothing to stop or restart once stopped.
    expect(screen.queryByRole("button", { name: "Stop listening" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Listen again from the start" })).toBeNull();
  });

  it("returns to Listen when the audio ends", async () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Listen" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Pause listening" })).toBeInTheDocument());

    act(() => audios[0].onended?.());

    expect(screen.getByRole("button", { name: "Listen" })).toBeInTheDocument();
  });

  it.each([
    [402, "trial"],
    [404, "not_in_lesson"],
    [409, "language"],
    [422, "language"],
    [503, "busy"],
    [502, "unavailable"],
  ] as const)("a %s from the server says why in plain words and leaves reading available", async (status, problem) => {
    expect(problemFor(status)).toBe(problem);
    fetchAudio = vi.fn(async () => {
      throw new ListenError(problem);
    });
    show();
    fireEvent.click(screen.getByRole("button", { name: "Listen" }));

    await waitFor(() => expect(document.body.textContent).toContain(LISTEN_MESSAGES[problem]));
    expect(screen.getByRole("button", { name: "Listen" })).toBeEnabled();
  });

  it("a browser that refuses to play says so instead of failing silently", async () => {
    FakeAudio.refuse = true;
    show();
    fireEvent.click(screen.getByRole("button", { name: "Listen" }));

    await waitFor(() => expect(document.body.textContent).toContain(LISTEN_MESSAGES.unsupported));
    expect(screen.getByRole("button", { name: "Listen" })).toBeEnabled();
  });

  it("releases the audio when the learner leaves the part", async () => {
    const view = show();
    fireEvent.click(screen.getByRole("button", { name: "Listen" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Pause listening" })).toBeInTheDocument());

    view.unmount();

    expect(revoked).toEqual(["blob:synthetic"]);
    expect(audios[0].pause).toHaveBeenCalled();
  });

  it("has labelled controls a keyboard and a screen reader can use", () => {
    show();
    expect(screen.getByRole("group", { name: "Listen to part 1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Listen" })).toBeInTheDocument();
    expect(screen.getAllByRole("status").every((s) => s.getAttribute("aria-live") === "polite")).toBe(true);
  });
});

describe("when the group steps aside", () => {
  it("shows nothing for a text whose language is unknown", () => {
    show({ audible: false });
    expect(screen.queryByRole("button", { name: "Listen" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Give reading a try/ })).toBeNull();
  });

  it("stops the part when a voice session starts, and hides while it is on", async () => {
    const audio = audioDeps();
    const controls = (voice: boolean) => (
      <ReadingControls instanceId="inst-1" passageId="p-1" segment={1} text={TEXT} audio={audio} canCapture={captureOff} voice={voice} />
    );
    const { rerender } = render(controls(false));
    fireEvent.click(screen.getByRole("button", { name: "Listen" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Pause listening" })).toBeInTheDocument());
    rerender(controls(true));
    expect(audios[0].pause).toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /Listen|Pause/ })).toBeNull();
  });
});

describe("read-aloud practice", () => {
  it("is not offered where the browser cannot capture audio, and the rest of the controls still work", () => {
    show({ canCapture: () => false });
    expect(screen.queryByRole("button", { name: /Give reading a try/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Listen" })).toBeInTheDocument();
  });

  it("is offered, optional, and asks for nothing until the learner starts", () => {
    const socket = vi.fn();
    const capture: ReadAloudDeps = { openSocket: socket as unknown as () => SocketLike, openMic: vi.fn() };
    show({ canCapture: () => true, capture });

    fireEvent.click(screen.getByRole("button", { name: /Give reading a try/ }));

    expect(screen.getByRole("region", { name: "Reading practice" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Reading practice" })).toHaveTextContent("SYNTHETIC one. SYNTHETIC two. SYNTHETIC three.");
    expect(socket).not.toHaveBeenCalled();
    expect(capture.openMic).not.toHaveBeenCalled();
  });
});

describe("the tutor has the speaker", () => {
  afterEach(() => useLessonStore.setState({ tutorVoiceBusy: false, payload: null }));

  it("stops the part the moment the tutor starts speaking", async () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Listen" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Pause listening" })).toBeInTheDocument());

    act(() => tutorStartsSpeaking());

    expect(audios[0].paused).toBe(true);
    expect(audios[0].currentTime).toBe(0);
    expect(screen.getByRole("button", { name: "Listen" })).toBeInTheDocument();
  });

  it("never starts a part still loading when the tutor speaks first", async () => {
    let arrive: (blob: Blob) => void = () => {};
    fetchAudio = vi.fn(() => new Promise<Blob>((resolve) => (arrive = resolve)));
    show();
    fireEvent.click(screen.getByRole("button", { name: "Listen" }));
    await waitFor(() => expect(fetchAudio).toHaveBeenCalled());

    act(() => tutorStartsSpeaking());
    await act(async () => arrive(new Blob(["x"], { type: "audio/wav" })));

    expect(audios.every((a) => a.play.mock.calls.length === 0)).toBe(true);
    expect(screen.getByRole("button", { name: "Listen" })).toBeEnabled();
  });

  it("waits for the tutor on a step that is not a reading step", () => {
    useLessonStore.setState({ tutorVoiceBusy: true });
    show();
    expect(screen.getByRole("button", { name: "Listen" })).toBeDisabled();
  });

  it("keeps Listen on a reading step while the tutor talks", () => {
    useLessonStore.setState({ tutorVoiceBusy: true, payload: { node: { reading_role: "reading" } } as never });
    show();
    expect(screen.getByRole("button", { name: "Listen" })).toBeEnabled();
  });
});
