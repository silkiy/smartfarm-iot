"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { AddDeviceForm } from "@/components/devices/AddDeviceForm";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function AddDeviceDialog() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <Plus size={17} strokeWidth={1.75} aria-hidden="true" />
        Tambah perangkat
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Daftarkan perangkat ESP32"
        description="Tambahkan kontroler hidroponik untuk membuat API key sekali lihat."
      >
        <AddDeviceForm />
      </Modal>
    </>
  );
}
