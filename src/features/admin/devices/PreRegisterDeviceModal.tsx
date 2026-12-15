"use client";

import { useState } from "react";

import { registerDevice } from "../adminService";
import { FormModal } from "../components/ui/FormModal";
import { ADMIN_INPUT, ADMIN_LABEL } from "../components/ui/fields";
import type { FleetRow } from "./types";

/**
 * Pre-register a unit by its serial, before it first reports
 * (`POST /admin/devices`). Offered only while the `devices` group's writes go
 * to the new backend: the MVP has no such route.
 */
export function PreRegisterDeviceModal({
  onClose,
  onRegistered,
}: {
  onClose: () => void;
  onRegistered: (row: FleetRow) => void;
}) {
  const [serial, setSerial] = useState("");
  const [label, setLabel] = useState("");
  const [model, setModel] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    const s = serial.trim();
    if (!s) {
      setError("A serial is required.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const row = await registerDevice({
        serial: s,
        label: label.trim() || undefined,
        device_model: model.trim() || undefined,
      });
      onRegistered(row);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The unit could not be pre-registered.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormModal
      title="Pre-register a unit"
      subtitle="Add a unit by its serial before it first reports. It shows in the list from then on."
      onClose={onClose}
      onSubmit={() => void submit()}
      submitLabel="Pre-register"
      submitting={submitting}
      submitDisabled={!serial.trim()}
      error={error}
    >
      <div>
        <label htmlFor="prereg-serial" className={ADMIN_LABEL}>
          Serial *
        </label>
        <input
          id="prereg-serial"
          value={serial}
          onChange={(e) => setSerial(e.target.value)}
          maxLength={128}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          placeholder="As printed on the unit"
          className={`${ADMIN_INPUT} font-mono`}
        />
      </div>
      <div>
        <label htmlFor="prereg-label" className={ADMIN_LABEL}>
          Label
        </label>
        <input
          id="prereg-label"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          maxLength={120}
          autoComplete="off"
          placeholder="e.g. Bench 3"
          className={ADMIN_INPUT}
        />
      </div>
      <div>
        <label htmlFor="prereg-model" className={ADMIN_LABEL}>
          Model
        </label>
        <input
          id="prereg-model"
          value={model}
          onChange={(e) => setModel(e.target.value)}
          maxLength={80}
          autoComplete="off"
          placeholder="Optional"
          className={ADMIN_INPUT}
        />
      </div>
    </FormModal>
  );
}
