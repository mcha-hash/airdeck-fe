import { toast } from "sonner";
import { usePersistentToastStore } from "@/store/use-persistent-toast-store";

function persistentOptions() {
  usePersistentToastStore.getState().increment();
  let done = false;
  const onDone = () => {
    if (done) return;
    done = true;
    usePersistentToastStore.getState().decrement();
  };
  return {
    duration: Infinity,
    closeButton: true,
    onDismiss: onDone,
    onAutoClose: onDone,
  };
}

export const persistentToast = {
  message: (msg: string) => toast(msg, persistentOptions()),
  success: (msg: string) => toast.success(msg, persistentOptions()),
  error: (msg: string) => toast.error(msg, persistentOptions()),
  warning: (msg: string) => toast.warning(msg, persistentOptions()),
  info: (msg: string) => toast.info(msg, persistentOptions()),
};
