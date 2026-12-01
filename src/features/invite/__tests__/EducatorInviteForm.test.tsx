import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

import { EducatorInviteForm } from "../EducatorInviteForm";
import { EDUCATOR_FORM_ACTION } from "../educatorForm";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset().mockResolvedValue(new Response(null));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const next = () => fireEvent.click(screen.getByRole("button", { name: "Continue to teaching context" }));
const submit = () => fireEvent.click(screen.getByRole("button", { name: "Request my educator invite" }));
const pick = (name: string) => fireEvent.click(screen.getByRole("radio", { name }));
const tick = (name: string | RegExp) => fireEvent.click(screen.getByRole("checkbox", { name }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const select = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

function fillSchoolValid(role: "Teacher" | "Other" = "Teacher") {
  type("Your full name", " Anita Rao ");
  type("WhatsApp number", "+91 98765 43210");
  type("Email address", "anita@school.edu.in");
  pick(role);
  if (role === "Other") type("Other role", "Counsellor");
  type("School / institution", "Delhi Public School");
  type("City", "Pune");
  select("School board", "ICSE");
  next();
}

function fillTeachingValid() {
  fireEvent.click(screen.getByText("Choose classes"));
  tick("Class 7");
  tick("Class 3");
  fireEvent.click(screen.getByText("Choose subjects"));
  tick("Science");
  select("How did you hear about us?", "DIDAC");
  tick(/contact me on WhatsApp/);
}

function fillValid() {
  fillSchoolValid();
  fillTeachingValid();
}

describe("EducatorInviteForm", () => {
  it("asks for every required answer before sending anything", () => {
    render(<EducatorInviteForm />);
    next();
    for (const msg of [
      "Please enter your full name.",
      "Enter a 10-digit WhatsApp number.",
      "Enter a valid email address.",
      "Choose your role.",
      "Enter your school or institution.",
      "Enter your city.",
      "Choose a school board.",
    ]) {
      expect(screen.getByText(msg)).toBeInTheDocument();
    }

    fillSchoolValid();
    submit();
    for (const msg of [
      "Pick at least one class.",
      "Pick at least one subject.",
      "Let us know how you found us.",
      "We need this to send your invite.",
    ]) {
      expect(screen.getByText(msg)).toBeInTheDocument();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("wants the text when Other is picked for role", () => {
    render(<EducatorInviteForm />);
    pick("Other");
    next();
    expect(screen.getByText("What's your role?")).toBeInTheDocument();
  });

  it("posts the educator's answers to their Google Form", async () => {
    render(<EducatorInviteForm />);
    fillValid();
    submit();

    expect(await screen.findByText("You're on the list!")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(EDUCATOR_FORM_ACTION);
    expect(init.mode).toBe("no-cors");
    const body = init.body as URLSearchParams;
    expect(body.get("entry.1947303286")).toBe("Anita Rao");
    expect(body.get("entry.737773296")).toBe("+91 9876543210");
    expect(body.get("entry.1522013125")).toBe("anita@school.edu.in");
    expect(body.get("entry.1078625606")).toBe("Delhi Public School");
    expect(body.get("entry.946656613")).toBe("Pune");
    expect(body.get("entry.103157093")).toBe("Teacher");
    expect(body.get("entry.558547876")).toBe("ICSE");
    // In the form's own order, whatever order they were ticked in.
    expect(body.getAll("entry.1024343567")).toEqual(["Class 3", "Class 7"]);
    expect(body.getAll("entry.2096216895")).toEqual(["Science"]);
    expect(body.get("entry.1415375585")).toBe("DIDAC");
    expect(body.get("entry.688595184")).toBe("Yes, contact me on WhatsApp");
  });

  it("sends an Other role as Google's Other answer", async () => {
    render(<EducatorInviteForm />);
    fillSchoolValid("Other");
    fillTeachingValid();
    submit();
    await screen.findByText("You're on the list!");
    const body = fetchMock.mock.calls[0][1].body as URLSearchParams;
    expect(body.get("entry.103157093")).toBe("__other_option__");
    expect(body.get("entry.103157093.other_option_response")).toBe("Counsellor");
  });

  it("treats Enter on step 1 as Continue, not a silent final send", () => {
    render(<EducatorInviteForm />);
    type("Your full name", "Anita Rao");
    type("WhatsApp number", "98765 43210");
    type("Email address", "anita@school.edu.in");
    pick("Teacher");
    type("School / institution", "Delhi Public School");
    type("City", "Pune");
    select("School board", "ICSE");
    fireEvent.submit(screen.getByLabelText("City").closest("form")!);

    expect(screen.getByRole("heading", { name: /Tell us about your teaching/ })).toBeInTheDocument();
    expect(screen.queryByText("Pick at least one class.")).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows step 1's errors when Enter is pressed on an incomplete step 1", () => {
    render(<EducatorInviteForm />);
    fireEvent.submit(screen.getByLabelText("City").closest("form")!);
    expect(screen.getByText("Please enter your full name.")).toBeInTheDocument();
    expect(screen.queryByText("Pick at least one class.")).not.toBeInTheDocument();
  });

  it("moves focus to the new step's heading, and back", () => {
    render(<EducatorInviteForm />);
    fillSchoolValid();
    expect(screen.getByRole("heading", { name: /Tell us about your teaching/ })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("heading", { name: /Tell us about you and your school/ })).toHaveFocus();
  });

  it("moves focus to the first field with an error", () => {
    render(<EducatorInviteForm />);
    type("Your full name", "Anita Rao");
    next();
    expect(screen.getByLabelText("WhatsApp number")).toHaveFocus();
  });

  it("focuses a chip group when it holds the first error", () => {
    render(<EducatorInviteForm />);
    type("Your full name", "Anita Rao");
    type("WhatsApp number", "98765 43210");
    type("Email address", "anita@school.edu.in");
    select("School board", "ICSE");
    next();
    expect(screen.getByRole("radio", { name: "Teacher" })).toHaveFocus();
  });

  it("focuses the multi-select when step 2's first error is there", () => {
    render(<EducatorInviteForm />);
    fillSchoolValid();
    submit();
    expect(screen.getByText("Choose classes").closest("summary")).toHaveFocus();
  });

  it("marks the current step for assistive tech", () => {
    render(<EducatorInviteForm />);
    const progress = screen.getByRole("list", { name: "Form progress" });
    expect(progress.querySelector('[aria-current="step"]')).toHaveTextContent("Your school");
    fillSchoolValid();
    expect(progress.querySelector('[aria-current="step"]')).toHaveTextContent("Teaching context");
  });

  it("says so when the send fails", async () => {
    fetchMock.mockRejectedValue(new TypeError("offline"));
    render(<EducatorInviteForm />);
    fillValid();
    submit();
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Couldn't send"));
  });
});
