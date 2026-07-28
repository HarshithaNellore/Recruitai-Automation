interface StepperProps {
  currentStep: number;
}

export default function Stepper({ currentStep }: StepperProps) {
  const steps = [
    { id: 1, label: 'Search' },
    { id: 2, label: 'Results' },
    { id: 3, label: 'Outreach' },
  ];

  return (
    <div className="flex items-center justify-between mb-8 px-4 relative">
      <div className="absolute top-1/2 left-10 right-10 h-0.5 bg-gray-200 -z-10 -translate-y-1/2"></div>
      
      {steps.map((step) => {
        const isPast = currentStep > step.id;
        const isCurrent = currentStep === step.id;
        
        let circleClass = 'w-9 h-9 rounded-full flex items-center justify-center font-bold mb-1.5 text-sm ';
        let textClass = 'text-xs font-semibold ';
        
        if (isPast) {
          circleClass += 'bg-green-500 text-white shadow-sm';
          textClass += 'text-green-600';
        } else if (isCurrent) {
          circleClass += 'bg-blue-600 text-white shadow-sm';
          textClass += 'text-blue-600';
        } else {
          circleClass += 'bg-gray-200 text-gray-500';
          textClass = 'text-xs font-medium text-gray-500';
        }

        return (
          <div key={step.id} className="flex flex-col items-center">
            <div className={circleClass}>
              {isPast ? (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7"></path>
                </svg>
              ) : (
                step.id
              )}
            </div>
            <span className={textClass}>{step.label}</span>
          </div>
        );
      })}
    </div>
  );
}
