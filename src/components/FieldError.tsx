import { AlertIcon } from './icons/AlertIcon';

type FieldErrorProps = {
  id: string;
  message: string;
};

// 錯誤同時用圖示與文字表示，不只靠顏色（NFR-COM-06）
export function FieldError({ id, message }: FieldErrorProps) {
  return (
    <p id={id} className="mt-1 flex items-center gap-1 text-caption text-error">
      <AlertIcon className="size-4" />
      {message}
    </p>
  );
}
