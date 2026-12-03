import { describe, it, expect } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { renderToString } from "react-dom/server";

import { SceneArt } from "../SceneArt";
import { LOGIN_SCENE } from "../../authArt";

describe("SceneArt", () => {
  it("puts the first frame in the HTML, so the scene is never a blank gap while its move loads", () => {
    const html = renderToString(<SceneArt art={LOGIN_SCENE} />);
    expect(html).toContain(LOGIN_SCENE.start);
    expect(html).not.toContain(LOGIN_SCENE.sprite.src);
  });

  it("shows the finished scene where the move can't play (no Web Animations here, as under reduced motion)", async () => {
    const { container } = render(<SceneArt art={LOGIN_SCENE} />);
    await waitFor(() => expect(container.querySelector("img")).toHaveAttribute("src", LOGIN_SCENE.src));
  });

  it("is decorative", () => {
    const { container } = render(<SceneArt art={LOGIN_SCENE} />);
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector("img")).toHaveAttribute("alt", "");
  });
});
