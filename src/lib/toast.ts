import { toast } from "sonner";
import { usePersistentToastStore } from "@/store/use-persistent-toast-store";
import { recordToast } from "@/lib/toast-history";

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
  // bare toast() 는 interceptor 가 못 잡으므로 여기서 직접 기록. (나머지 레벨은 toast.* 래핑으로 자동 캡처)
  message: (msg: string) => {
    recordToast("message", msg);
    return toast(msg, persistentOptions());
  },
  success: (msg: string) => toast.success(msg, persistentOptions()),
  error: (msg: string) => toast.error(msg, persistentOptions()),
  warning: (msg: string) => toast.warning(msg, persistentOptions()),
  info: (msg: string) => toast.info(msg, persistentOptions()),
};
