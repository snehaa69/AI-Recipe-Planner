export interface LanguageOption {
  code: string;
  label: string;
  native: string;
  greeting: string;
  samplePrompt: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    code: 'English',
    label: 'English',
    native: 'English',
    greeting: 'Welcome back',
    samplePrompt: 'I have rice, tomato, potato, onion and green chilli. Suggest a healthy dinner.',
  },
  {
    code: 'Kannada',
    label: 'Kannada',
    native: 'ಕನ್ನಡ',
    greeting: 'ಮತ್ತೆ ಸ್ವಾಗತ',
    samplePrompt: 'ನನ್ನ ಬಳಿ ಅಕ್ಕಿ, ಟೊಮೆಟೊ, ಆಲೂಗಡ್ಡೆ, ಈರುಳ್ಳಿ ಮತ್ತು ಹಸಿ ಮೆಣಸಿನಕಾಯಿ ಇದೆ. ಆರೋಗ್ಯಕರ ಅಡುಗೆ ಸೂಚಿಸಿ.',
  },
  {
    code: 'Hindi',
    label: 'Hindi',
    native: 'हिन्दी',
    greeting: 'पुनः स्वागत है',
    samplePrompt: 'मेरे पास चावल, टमाटर, आलू, प्याज और हरी मिर्च है। एक स्वादिष्ट और स्वस्थ रेसिपी बताएं।',
  },
  {
    code: 'Marathi',
    label: 'Marathi',
    native: 'मराठी',
    greeting: 'पुन्हा स्वागत आहे',
    samplePrompt: 'माझ्याकडे भात, टोमॅटो, बटाटा, कांदा आणि हिरवी मिरची आहे. पौष्टिक रेसिपी सांगा.',
  },
  {
    code: 'Tamil',
    label: 'Tamil',
    native: 'தமிழ்',
    greeting: 'மீண்டும் வருக',
    samplePrompt: 'என்னிடம் அரிசி, தக்காளி, உருளைக்கிழங்கு, வெங்காயம் மற்றும் பச்சை மிளகாய் உள்ளது. ஆரோக்கியமான சமையல் சொல்லுங்கள்.',
  },
  {
    code: 'Telugu',
    label: 'Telugu',
    native: 'తెలుగు',
    greeting: 'తిరిగి స్వాగతం',
    samplePrompt: 'నా దగ్గర బియ్యం, టొమాటో, బంగాళాదుంప, ఉల్లిపాయ మరియు పచ్చిమిర్చి ఉన్నాయి. ఆరోగ్యకరమైన వంటకం చెప్పండి.',
  },
  {
    code: 'Malayalam',
    label: 'Malayalam',
    native: 'മലയാളം',
    greeting: 'വീണ്ടും സ്വാഗതം',
    samplePrompt: 'എന്റെ കയ്യിൽ അരി, തക്കാളി, ഉരുളക്കിഴങ്ങ്, ഉള്ളി, പച്ചമുളക് എന്നിവയുണ്ട്. ആരോഗ്യകരമായ വിഭവം പറയൂ.',
  },
  {
    code: 'Bengali',
    label: 'Bengali',
    native: 'বাংলা',
    greeting: 'আবার স্বাগতম',
    samplePrompt: 'আমার কাছে চাল, টমেটো, আলু, পেঁয়াজ এবং কাঁচা মরিচ আছে। একটি স্বাস্থ্যকর রেসিপি বলুন।',
  },
  {
    code: 'Gujarati',
    label: 'Gujarati',
    native: 'ગુજરાતી',
    greeting: 'ફરી સ્વાગત છે',
    samplePrompt: 'મારી પાસે ભાત, ટમેટાં, બટાકા, ડુંગળી અને લીલા મરચાં છે. પૌષ્ટિક રેસીપી જણાવો.',
  },
  {
    code: 'Punjabi',
    label: 'Punjabi',
    native: 'ਪੰਜਾਬੀ',
    greeting: 'ਮੁੜ ਜੀ ਆਇਆਂ ਨੂੰ',
    samplePrompt: 'ਮੇਰੇ ਕੋਲ ਚੌਲ, ਟਮਾਟਰ, ਆਲੂ, ਪਿਆਜ਼ ਅਤੇ ਹਰੀ ਮਿਰਚ ਹੈ। ਇੱਕ ਸਿਹਤਮੰਦ ਰੈਸਿਪੀ ਦੱਸੋ।',
  },
];

export const CHAT_LANGUAGE_OPTIONS = [
  { code: 'Auto', label: 'Auto Detect', native: 'Auto' },
  ...SUPPORTED_LANGUAGES.map((l) => ({ code: l.code, label: l.label, native: l.native })),
];

export function getLanguageGreeting(languageCode: string): string {
  return SUPPORTED_LANGUAGES.find((l) => l.code === languageCode)?.greeting || 'Welcome back';
}
