interface ToastProps {
  show: boolean;
  message: string;
}

export default function Toast({ show, message }: ToastProps) {
  return (
    <div className={`fixed bottom-6 right-6 bg-gray-900 text-white px-5 py-3 rounded-lg shadow-xl font-medium text-sm flex items-center space-x-2 z-50 toast-transition ${show ? 'toast-visible' : 'toast-hidden'}`}>
      <svg className="w-4 h-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7"></path>
      </svg>
      <span>{message}</span>
    </div>
  );
}
