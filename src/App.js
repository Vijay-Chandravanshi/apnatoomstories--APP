import React, { useState, useEffect, useRef } from "react";
import {
  Home,
  Search,
  Heart,
  User,
  Clock,
  BookOpen,
  Star,
  Sparkles,
  ChevronRight,
  Plus,
  X,
  Wand2,
  ArrowLeft,
  Share2,
  Volume2,
  StopCircle,
  LogOut,
  Globe,
  Brain,
  CheckCircle2,
  XCircle,
  MessageSquare,
  Send,
  AlertTriangle,
  Music,
  Library,
  MessageCircle,
  Feather,
} from "lucide-react";

// --- FIREBASE IMPORTS ---
import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  onSnapshot,
  query,
  addDoc,
  serverTimestamp,
  doc,
  setDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
  getDoc,
} from "firebase/firestore";

// --- CONFIGURATION ---

// 1. FIREBASE CONFIG
const firebaseConfig = {
  apiKey: "AIzaSyDbH7IC-KYeOHQdudery0foQgeH04mkmX4",
  authDomain: "apna-toon-stories-app.firebaseapp.com",
  projectId: "apna-toon-stories-app",
  storageBucket: "apna-toon-stories-app.firebasestorage.app",
  messagingSenderId: "349839898094",
  appId: "1:349839898094:web:67ae84cad437f0c1964aff",
};

// 2. GEMINI API KEY HANDLING
const getGeminiKey = () => {
  if (
    typeof process !== "undefined" &&
    process.env &&
    process.env.REACT_APP_GEMINI_API_KEY
  ) {
    return process.env.REACT_APP_GEMINI_API_KEY;
  }
  return "AIzaSyDUly1w5I9PW2QITqPGaJcdXkYjr6jxnto"; // Fallback key
};

// 3. BRANDING (LOGO)
const logoUrl = "";

// --- INITIALIZE FIREBASE ---
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- HELPER: PCM to WAV Converter ---
const pcmToWav = (pcmData, sampleRate = 24000) => {
  const headerLength = 44;
  const wavData = new Uint8Array(headerLength + pcmData.byteLength);
  const view = new DataView(wavData.buffer);
  view.setUint32(0, 1179011410, false);
  view.setUint32(4, 36 + pcmData.byteLength, true);
  view.setUint32(8, 1163280727, false);
  view.setUint32(12, 544501094, false);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(36, 1635017060, false);
  view.setUint32(40, pcmData.byteLength, true);
  wavData.set(new Uint8Array(pcmData), headerLength);
  return wavData.buffer;
};

export default function ApnaToonApp() {
  // --- STATE ---
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [stories, setStories] = useState([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [activeTab, setActiveTab] = useState("All");
  const [activeNav, setActiveNav] = useState("Home");
  const [readingStory, setReadingStory] = useState(null);
  const [savedStoryIds, setSavedStoryIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");

  // --- GEMINI STATES ---
  const [isCreatorOpen, setCreatorOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedStory, setGeneratedStory] = useState(null);

  // --- FEATURE STATES ---
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const audioRef = useRef(null);
  const [isSequelLoading, setIsSequelLoading] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [originalContent, setOriginalContent] = useState(null);
  const [isPoemLoading, setIsPoemLoading] = useState(false);
  const [targetLang, setTargetLang] = useState("Hindi"); // Default language

  // --- DICTIONARY STATES ---
  const [isDictionaryOpen, setDictionaryOpen] = useState(false);
  const [dictWord, setDictWord] = useState("");
  const [dictResult, setDictResult] = useState(null);
  const [isLookingUp, setIsLookingUp] = useState(false);

  // --- CHAT WITH HERO STATES ---
  const [isChatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  // --- QUIZ STATES ---
  const [isQuizOpen, setQuizOpen] = useState(false);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [showQuizResult, setShowQuizResult] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState(null);

  // --- FEEDBACK STATES ---
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState("");
  const [isSendingFeedback, setIsSendingFeedback] = useState(false);

  // Categories & Languages
  const categories = [
    {
      name: "All",
      color:
        "bg-gradient-to-br from-orange-400 to-pink-500 text-white shadow-orange-200",
    },
    {
      name: "Moral Stories",
      color:
        "bg-white text-gray-600 border border-gray-100 hover:bg-red-50 hover:text-red-500",
    },
    {
      name: "Bedtime",
      color:
        "bg-white text-gray-600 border border-gray-100 hover:bg-blue-50 hover:text-blue-500",
    },
    {
      name: "Fantasy",
      color:
        "bg-white text-gray-600 border border-gray-100 hover:bg-purple-50 hover:text-purple-500",
    },
    {
      name: "Animal Tales",
      color:
        "bg-white text-gray-600 border border-gray-100 hover:bg-green-50 hover:text-green-500",
    },
  ];

  const languages = [
    "Hindi",
    "Bengali",
    "Marathi",
    "Gujarati",
    "Tamil",
    "Telugu",
    "Kannada",
    "Malayalam",
    "Punjabi",
    "Urdu",
  ];

  // --- AUTH ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (error) {
      alert(`Login Failed: ${error.message}`);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setActiveNav("Home");
      setSearchQuery("");
    } catch (error) {
      console.error("Logout error", error);
    }
  };

  // --- FETCH DATA ---
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "stories"));
    const unsubscribeStories = onSnapshot(
      q,
      (snapshot) => {
        const fetchedStories = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        fetchedStories.sort((a, b) => a.id.localeCompare(b.id));
        setStories(fetchedStories);
        setDataLoading(false);
      },
      (error) => setDataLoading(false)
    );

    const userDocRef = doc(db, "users", user.uid);
    const unsubscribeUser = onSnapshot(userDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.savedStories) setSavedStoryIds(data.savedStories);
      }
    });

    return () => {
      unsubscribeStories();
      unsubscribeUser();
    };
  }, [user]);

  // --- HELPERS ---
  const toggleSave = async (e, id) => {
    e.stopPropagation();
    if (!user) return;
    const userDocRef = doc(db, "users", user.uid);
    try {
      const docSnap = await getDoc(userDocRef);
      if (!docSnap.exists()) await setDoc(userDocRef, { savedStories: [] });
      if (savedStoryIds.includes(id))
        await updateDoc(userDocRef, { savedStories: arrayRemove(id) });
      else await updateDoc(userDocRef, { savedStories: arrayUnion(id) });
    } catch (error) {
      console.error("Error updating likes:", error);
    }
  };

  const handleReadStory = (story) => {
    stopAudio();
    setReadingStory(story);
    setCreatorOpen(false);
    setOriginalContent(null);
    setIsTranslating(false);
    setDictionaryOpen(false);
    setChatOpen(false);
  };

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setIsPlayingAudio(false);
  };

  const getFilteredStories = () => {
    let filtered = stories;
    if (activeNav === "Saved")
      filtered = filtered.filter((story) => savedStoryIds.includes(story.id));
    if (activeNav === "Search" && searchQuery) {
      filtered = filtered.filter(
        (story) =>
          story.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          story.author.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    if (activeNav === "Home" && activeTab !== "All") {
      filtered = filtered.filter((story) => {
        if (Array.isArray(story.category))
          return story.category.includes(activeTab);
        return story.category === activeTab;
      });
    }
    return filtered;
  };

  const filteredStories = getFilteredStories();

  const getIcon = (type) => {
    switch (type) {
      case "star":
        return (
          <Star
            className="text-yellow-300 fill-yellow-300 drop-shadow-md"
            size={56}
          />
        );
      case "lion":
        return <span className="text-6xl drop-shadow-md filter">🦁</span>;
      case "tree":
        return <span className="text-6xl drop-shadow-md filter">🌳</span>;
      case "magic":
        return (
          <Sparkles className="text-purple-300 drop-shadow-md" size={56} />
        );
      case "music":
        return <Music className="text-pink-300 drop-shadow-md" size={56} />;
      default:
        return <BookOpen className="text-white/80" size={56} />;
    }
  };

  // --- FEEDBACK ---
  const handleSendFeedback = async () => {
    if (!feedbackText.trim()) return;
    setIsSendingFeedback(true);
    try {
      await addDoc(collection(db, "feedback"), {
        userId: user.uid,
        userName: user.displayName || "Anonymous",
        message: feedbackText,
        timestamp: serverTimestamp(),
      });
      setFeedbackText("");
      setIsFeedbackOpen(false);
      alert("Thanks! We got your message! 💌");
    } catch (error) {
      alert("Oops! Couldn't send message.");
    } finally {
      setIsSendingFeedback(false);
    }
  };

  // --- GEMINI ACTIONS ---
  const generateStory = async () => {
    if (!prompt) return;
    setIsGenerating(true);
    setGeneratedStory(null);
    const apiKey = getGeminiKey();
    try {
      if (!apiKey) throw new Error("API Key Missing.");
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Write a short, fun children's story (150 words) about: "${prompt}". Catchy title in bold.`,
                  },
                ],
              },
            ],
          }),
        }
      );
      const data = await res.json();
      if (data.error) throw new Error(data.error.message);
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      setGeneratedStory(text || "Magic failed! Try again.");
    } catch (error) {
      setGeneratedStory(`Oops! ${error.message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const openAIStory = () => {
    if (!generatedStory) return;
    let title = "My Magic Story";
    let content = generatedStory;
    const titleMatch = generatedStory.match(/\*\*(.*?)\*\*/);
    if (titleMatch) {
      title = titleMatch[1];
      content = generatedStory.replace(titleMatch[0], "").trim();
    }
    handleReadStory({
      id: 999,
      title,
      author: "Magic AI",
      category: "Custom",
      content,
      gradient: "from-pink-400 to-purple-500",
      accent: "bg-purple-100 text-purple-700",
      readTime: "2 min",
      iconType: "magic",
    });
  };

  const generateSequel = async () => {
    if (!readingStory?.content) return;
    setIsSequelLoading(true);
    const apiKey = getGeminiKey();
    try {
      if (!apiKey) throw new Error("API Key Missing");
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Continue story: "${
                      readingStory.title
                    }". Last part: "${readingStory.content.slice(
                      -100
                    )}". Write short sequel (150 words). Title like "**${
                      readingStory.title
                    }: Part 2**".`,
                  },
                ],
              },
            ],
          }),
        }
      );
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        let title = `${readingStory.title} Part 2`;
        let content = text;
        const titleMatch = text.match(/\*\*(.*?)\*\*/);
        if (titleMatch) {
          title = titleMatch[1];
          content = text.replace(titleMatch[0], "").trim();
        }
        const newCategory = Array.isArray(readingStory.category)
          ? readingStory.category
          : readingStory.category;
        handleReadStory({
          id: `sequel-${Date.now()}`,
          title,
          author: "Gemini ✨",
          category: newCategory,
          content,
          gradient: "from-pink-400 to-purple-500",
          accent: "bg-purple-100 text-purple-700",
          readTime: "2 min",
          iconType: "magic",
        });
      }
    } catch (e) {
      alert(e.message);
    } finally {
      setIsSequelLoading(false);
    }
  };

  const generatePoem = async () => {
    if (!readingStory?.content) return;
    setIsPoemLoading(true);
    const apiKey = getGeminiKey();
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Rewrite this story as a short, fun, rhyming poem for kids: "${readingStory.content}"`,
                  },
                ],
              },
            ],
          }),
        }
      );
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        setOriginalContent(readingStory.content);
        setReadingStory((prev) => ({ ...prev, content: text }));
      }
    } catch (e) {
      alert("Couldn't find a rhyme!");
    } finally {
      setIsPoemLoading(false);
    }
  };

  const translateStory = async () => {
    if (!readingStory?.content) return;
    if (originalContent) {
      setReadingStory((prev) => ({ ...prev, content: originalContent }));
      setOriginalContent(null);
      return;
    }
    setIsTranslating(true);
    const apiKey = getGeminiKey();
    try {
      if (!apiKey) throw new Error("API Key Missing");
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Translate to ${targetLang} (simple/fun for kids): "${readingStory.content}"`,
                  },
                ],
              },
            ],
          }),
        }
      );
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        setOriginalContent(readingStory.content);
        setReadingStory((prev) => ({ ...prev, content: text }));
      }
    } catch {
      alert("Translation failed.");
    } finally {
      setIsTranslating(false);
    }
  };

  const generateQuiz = async () => {
    if (!readingStory?.content) return;
    setQuizOpen(true);
    setQuizLoading(true);
    setQuizQuestions([]);
    setShowQuizResult(false);
    setQuizScore(0);
    setCurrentQuestionIndex(0);
    const apiKey = getGeminiKey();
    try {
      if (!apiKey) throw new Error("API Key Missing");
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Generate 3 multiple-choice questions for kids based on: "${readingStory.content}". Return RAW JSON Array: [{"question": "...", "options": ["A", "B", "C", "D"], "correctAnswer": "Exact String"}].`,
                  },
                ],
              },
            ],
          }),
        }
      );
      const data = await res.json();
      let text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      text = text.replace(/```json|```/g, "").trim();
      setQuizQuestions(JSON.parse(text));
    } catch {
      setQuizQuestions([]);
    } finally {
      setQuizLoading(false);
    }
  };

  const handleQuizAnswer = (option) => {
    setSelectedAnswer(option);
    if (option === quizQuestions[currentQuestionIndex].correctAnswer)
      setQuizScore((prev) => prev + 1);
    setTimeout(() => {
      if (currentQuestionIndex < quizQuestions.length - 1) {
        setCurrentQuestionIndex((prev) => prev + 1);
        setSelectedAnswer(null);
      } else setShowQuizResult(true);
    }, 1000);
  };

  const playStoryAudio = async () => {
    if (!readingStory?.content) return;
    if (isPlayingAudio) {
      stopAudio();
      return;
    }
    setAudioLoading(true);
    const apiKey = getGeminiKey();
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: readingStory.content }] }],
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } },
              },
            },
          }),
        }
      );
      const data = await res.json();
      const base64 =
        data.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64) {
        const bin = window.atob(base64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const wav = pcmToWav(bytes.buffer);
        const audio = new Audio(
          URL.createObjectURL(new Blob([wav], { type: "audio/wav" }))
        );
        audioRef.current = audio;
        audio.play();
        setIsPlayingAudio(true);
        audio.onended = () => setIsPlayingAudio(false);
      }
    } catch {
      console.error("TTS Error");
    } finally {
      setAudioLoading(false);
    }
  };

  // --- DICTIONARY ---
  const lookupWord = async () => {
    if (!dictWord.trim()) return;
    setIsLookingUp(true);
    setDictResult(null);
    const apiKey = getGeminiKey();
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Explain the word "${dictWord}" to a 5-year-old child. Keep it very short (1-2 sentences). Also provide a single emoji that best represents this word. Return RAW JSON: { "definition": "...", "emoji": "..." }`,
                  },
                ],
              },
            ],
          }),
        }
      );
      const data = await res.json();
      let text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      text = text.replace(/```json|```/g, "").trim();
      setDictResult(JSON.parse(text));
    } catch (e) {
      alert("Couldn't find that word magic!");
    } finally {
      setIsLookingUp(false);
    }
  };

  // --- CHAT WITH HERO ---
  const startCharacterChat = async () => {
    if (!readingStory?.content) return;
    setChatOpen(true);
    setChatLoading(true);
    setChatMessages([]);

    const apiKey = getGeminiKey();
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Based on this story: "${readingStory.content}". Identify the main character. Act as that character and say hello to a child reader. Keep it short and friendly. Return RAW JSON: {"character": "Name", "greeting": "Hello..."}`,
                  },
                ],
              },
            ],
          }),
        }
      );
      const data = await res.json();
      let text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      text = text.replace(/```json|```/g, "").trim();
      const result = JSON.parse(text);

      setChatMessages([
        { role: "system", text: `Chatting with ${result.character}` },
        { role: "bot", text: result.greeting },
      ]);
    } catch (e) {
      setChatMessages([
        {
          role: "bot",
          text: "Hello! I am a character from the story. What's your name?",
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const sendChatMessage = async () => {
    if (!chatInput.trim()) return;
    const userMsg = chatInput;
    setChatMessages((prev) => [...prev, { role: "user", text: userMsg }]);
    setChatInput("");
    setChatLoading(true);

    const apiKey = getGeminiKey();
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Context: You are the main character from the story "${readingStory.content}". The user (a child) says: "${userMsg}". Reply in character, keep it short, fun, and kid-friendly.`,
                  },
                ],
              },
            ],
          }),
        }
      );
      const data = await res.json();
      const reply = data.candidates?.[0]?.content?.parts?.[0]?.text;
      setChatMessages((prev) => [...prev, { role: "bot", text: reply }]);
    } catch (e) {
      // err
    } finally {
      setChatLoading(false);
    }
  };

  // --- RENDER ---
  if (authLoading)
    return (
      <div className="min-h-screen bg-[#FFF8F0] flex items-center justify-center">
        <div className="w-16 h-16 border-4 border-orange-200 border-t-orange-500 rounded-full animate-spin"></div>
      </div>
    );

  if (!user)
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#5B9BD5] to-[#4A90E2] flex flex-col items-center justify-center p-6 text-center relative overflow-hidden">
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Baloo+Bhai+2:wght@400;600;800&display=swap'); body { font-family: 'Baloo Bhai 2', cursive; }`}</style>
        <div
          className="absolute top-0 left-0 w-full h-full opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle, #fff 10%, transparent 10%)",
            backgroundSize: "30px 30px",
          }}
        ></div>
        <div className="absolute top-[-50px] left-[-50px] w-60 h-60 bg-white/20 rounded-full blur-3xl animate-pulse"></div>
        <div
          className="absolute bottom-[-50px] right-[-50px] w-80 h-80 bg-[#FFD700]/30 rounded-full blur-3xl animate-bounce"
          style={{ animationDuration: "5s" }}
        ></div>

        {logoUrl ? (
          <div className="w-36 h-36 bg-white rounded-full shadow-2xl mb-6 overflow-hidden border-[6px] border-white/50 animate-bounce">
            <img
              src={logoUrl}
              alt="Apna TOON"
              className="w-full h-full object-cover"
              onError={(e) => (e.target.style.display = "none")}
            />
          </div>
        ) : (
          <div className="bg-white/20 backdrop-blur-sm p-6 rounded-full shadow-2xl mb-6 animate-bounce border-4 border-white/30">
            <BookOpen size={64} className="text-white drop-shadow-md" />
          </div>
        )}

        <h1
          className="text-6xl font-extrabold text-[#FFD700] drop-shadow-lg mb-2 tracking-wide"
          style={{ textShadow: "3px 3px 0px #2a5a8a" }}
        >
          Apna TOON
        </h1>
        <p className="text-blue-100 text-2xl font-bold tracking-widest uppercase opacity-90 mb-12">
          Katha World
        </p>

        <div className="bg-white/10 backdrop-blur-md p-8 rounded-3xl border border-white/30 shadow-2xl max-w-sm w-full transform hover:scale-105 transition-all duration-300">
          <p className="text-white mb-8 text-xl font-bold">
            Ready for a magical adventure?
          </p>
          <button
            onClick={handleGoogleLogin}
            className="w-full bg-white hover:bg-gray-50 text-gray-800 font-bold py-4 px-6 rounded-2xl shadow-lg transition-all active:scale-95 flex items-center justify-center gap-4 group"
          >
            <div className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center overflow-hidden shrink-0 group-hover:rotate-12 transition-transform">
              <svg viewBox="0 0 24 24" className="w-full h-full">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  fill="#EA4335"
                />
              </svg>
            </div>
            <span className="text-lg">Start Exploring</span>
          </button>
        </div>
      </div>
    );

  // --- READER VIEW ---
  if (readingStory) {
    const hasContent = readingStory.content && readingStory.content.length > 0;
    const displayCategory = Array.isArray(readingStory.category)
      ? readingStory.category[0]
      : readingStory.category;

    return (
      <div className="min-h-screen bg-[#FAF3E0] font-serif animate-in slide-in-from-right duration-300 relative bg-[url('https://www.transparenttextures.com/patterns/cream-paper.png')]">
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Baloo+Bhai+2:wght@400;600;800&display=swap'); body { font-family: 'Baloo Bhai 2', cursive; }`}</style>

        {/* Sticky Header with Glass effect */}
        <div className="sticky top-0 bg-[#FAF3E0]/90 backdrop-blur-md border-b border-orange-200/50 p-4 flex justify-between items-center z-30 shadow-sm">
          <button
            onClick={() => handleReadStory(null)}
            className="p-2 rounded-full bg-white/50 hover:bg-orange-100 text-gray-700 transition-colors shadow-sm"
          >
            <ArrowLeft size={24} />
          </button>
          <div className="flex gap-2 items-center overflow-x-auto scrollbar-hide">
            {hasContent && (
              <>
                <button
                  onClick={startCharacterChat}
                  className="p-2 rounded-full bg-white hover:bg-purple-50 text-purple-600 transition-all shadow-sm"
                  title="Chat with Hero"
                >
                  <MessageCircle size={20} />
                </button>
                <div className="flex items-center bg-white rounded-full shadow-sm p-1 border border-gray-100">
                  {!originalContent && (
                    <select
                      value={targetLang}
                      onChange={(e) => setTargetLang(e.target.value)}
                      className="bg-transparent text-xs font-bold text-gray-600 outline-none pl-2 pr-1 w-16 cursor-pointer"
                    >
                      {languages.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    onClick={translateStory}
                    disabled={isTranslating}
                    className={`p-1.5 rounded-full transition-all ${
                      originalContent
                        ? "bg-indigo-100 text-indigo-600"
                        : "hover:bg-orange-50 text-gray-500"
                    }`}
                  >
                    {isTranslating ? (
                      <div className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Globe size={18} />
                    )}
                  </button>
                </div>
                <button
                  onClick={() => setDictionaryOpen(true)}
                  className="p-2 rounded-full bg-white hover:bg-orange-50 text-gray-700 transition-all shadow-sm"
                >
                  <Library size={20} />
                </button>
                <button
                  onClick={playStoryAudio}
                  disabled={audioLoading}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full font-sans text-xs font-bold transition-all shadow-sm ${
                    isPlayingAudio
                      ? "bg-red-100 text-red-600 ring-2 ring-red-200 animate-pulse"
                      : "bg-white text-orange-600 hover:bg-orange-50"
                  }`}
                >
                  {audioLoading ? (
                    <div className="w-4 h-4 border-2 border-orange-400 border-t-transparent rounded-full animate-spin" />
                  ) : isPlayingAudio ? (
                    <>
                      <StopCircle size={16} /> Stop
                    </>
                  ) : (
                    <>
                      <Volume2 size={16} /> Listen
                    </>
                  )}
                </button>
              </>
            )}
            <button
              onClick={(e) => toggleSave(e, readingStory.id)}
              className={`p-2 rounded-full bg-white shadow-sm transition-all ${
                savedStoryIds.includes(readingStory.id)
                  ? "text-red-500 scale-110"
                  : "text-gray-400 hover:text-gray-600"
              }`}
            >
              <Heart
                size={20}
                className={
                  savedStoryIds.includes(readingStory.id) ? "fill-red-500" : ""
                }
              />
            </button>
          </div>
        </div>

        <div className="max-w-3xl mx-auto p-6 pb-32">
          {/* Story Header Card */}
          <div
            className={`w-full h-56 rounded-3xl bg-gradient-to-br ${
              readingStory.gradient || "from-blue-400 to-indigo-600"
            } flex flex-col items-center justify-center mb-8 shadow-xl relative overflow-hidden group`}
          >
            <div className="absolute top-0 left-0 w-full h-full bg-black/10 group-hover:bg-transparent transition-colors"></div>
            {/* Simple particle effects */}
            <div className="absolute top-4 left-8 text-white/30 animate-bounce delay-100">
              <Star size={16} />
            </div>
            <div className="absolute bottom-6 right-10 text-white/20 animate-pulse">
              <Star size={24} />
            </div>
            <div className="transform transition-transform duration-700 group-hover:scale-110 group-hover:rotate-6 z-10">
              {getIcon(readingStory.iconType)}
            </div>
          </div>

          <h1 className="text-4xl font-extrabold text-gray-900 mb-3 leading-tight tracking-tight text-center">
            {readingStory.title}
          </h1>

          <div className="flex justify-center items-center gap-4 text-sm text-gray-500 mb-10 font-bold flex-wrap">
            <span className="flex items-center gap-1 bg-white px-3 py-1 rounded-full shadow-sm">
              <User size={14} className="text-orange-400" />{" "}
              {readingStory.author}
            </span>
            <span className="flex items-center gap-1 bg-white px-3 py-1 rounded-full shadow-sm">
              <Clock size={14} className="text-blue-400" />{" "}
              {readingStory.readTime}
            </span>
            <span
              className={`px-3 py-1 rounded-full ${
                readingStory.accent || "bg-gray-100 text-gray-600"
              } text-xs font-extrabold uppercase tracking-wide shadow-sm`}
            >
              {displayCategory}
            </span>
          </div>

          <div className="prose prose-lg prose-orange text-gray-800 leading-loose font-medium max-w-none">
            {hasContent ? (
              readingStory.content.split("\n").map((paragraph, idx) => (
                <p
                  key={idx}
                  className={`mb-6 ${
                    idx === 0
                      ? "first-letter:text-5xl first-letter:font-bold first-letter:text-orange-500 first-letter:mr-1 first-letter:float-left"
                      : ""
                  }`}
                >
                  {paragraph}
                </p>
              ))
            ) : (
              <div className="bg-red-50 border-2 border-red-100 rounded-3xl p-8 text-center shadow-sm">
                <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
                  <AlertTriangle className="text-red-500" size={32} />
                </div>
                <h3 className="text-xl font-bold text-red-700 mb-2">
                  Oops! The pages are blank.
                </h3>
                <p className="text-gray-600 mb-4">
                  It looks like the <b>content</b> field is missing.
                </p>
                {readingStory.desc && (
                  <div className="bg-white p-4 rounded-xl border border-red-100 text-gray-500 italic text-sm shadow-sm">
                    Description: {readingStory.desc}
                  </div>
                )}
              </div>
            )}
          </div>

          {hasContent && (
            <div className="mt-16 pt-10 border-t-2 border-orange-100 text-center space-y-6">
              <p className="text-orange-300 text-2xl font-black tracking-widest">
                THE END
              </p>
              <div className="flex gap-3 flex-wrap">
                <button
                  onClick={generateQuiz}
                  className="flex-1 min-w-[140px] py-4 bg-white border-2 border-orange-100 text-orange-600 rounded-2xl font-sans font-bold shadow-md hover:bg-orange-50 hover:border-orange-200 hover:shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2 group"
                >
                  <Brain
                    size={20}
                    className="group-hover:rotate-12 transition-transform"
                  />{" "}
                  Play Quiz
                </button>
                <button
                  onClick={generatePoem}
                  disabled={isPoemLoading}
                  className="flex-1 min-w-[140px] py-4 bg-white border-2 border-pink-200 text-pink-600 rounded-2xl font-sans font-bold shadow-md hover:bg-pink-50 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  {isPoemLoading ? (
                    <Sparkles className="animate-spin text-pink-400" />
                  ) : (
                    <Feather size={20} />
                  )}{" "}
                  {isPoemLoading ? "Writing..." : "Read as Poem"}
                </button>
                <button
                  onClick={generateSequel}
                  disabled={isSequelLoading}
                  className="flex-1 min-w-[140px] py-4 bg-gradient-to-r from-purple-500 to-indigo-600 text-white rounded-2xl font-sans font-bold shadow-lg hover:shadow-purple-200 hover:-translate-y-1 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  {isSequelLoading ? (
                    <Sparkles className="animate-spin" />
                  ) : (
                    <Sparkles />
                  )}{" "}
                  {isSequelLoading ? "Creating..." : "Magic Sequel"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Dictionary Modal */}
        {isDictionaryOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white w-full max-w-md rounded-[32px] p-8 shadow-2xl relative animate-in zoom-in-95 border-4 border-green-100">
              <button
                onClick={() => setDictionaryOpen(false)}
                className="absolute top-4 right-4 bg-gray-100 p-2 rounded-full text-gray-500 hover:bg-gray-200 transition-colors"
              >
                <X size={20} />
              </button>
              <div className="flex flex-col items-center mb-6">
                <div className="bg-green-100 p-4 rounded-full mb-3 shadow-inner">
                  <Library className="text-green-600" size={36} />
                </div>
                <h2 className="text-3xl font-extrabold text-gray-800 text-center">
                  Visual Dictionary
                </h2>
                <p className="text-gray-500 font-medium">
                  What word should we explain?
                </p>
              </div>

              <div className="flex gap-2 mb-6">
                <input
                  type="text"
                  value={dictWord}
                  onChange={(e) => setDictWord(e.target.value)}
                  placeholder="e.g. Astronaut"
                  className="flex-1 p-4 rounded-2xl border-2 border-green-100 bg-green-50/50 focus:border-green-400 focus:bg-white outline-none font-bold text-lg text-gray-700"
                />
                <button
                  onClick={lookupWord}
                  disabled={!dictWord || isLookingUp}
                  className="bg-green-500 hover:bg-green-600 text-white p-4 rounded-2xl font-bold shadow-lg active:scale-95 transition-all"
                >
                  {isLookingUp ? (
                    <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Search size={24} />
                  )}
                </button>
              </div>

              {dictResult && (
                <div className="bg-green-50 p-6 rounded-2xl border-2 border-green-200 text-center animate-in fade-in slide-in-from-bottom-4">
                  <div className="text-7xl mb-4 animate-bounce">
                    {dictResult.emoji}
                  </div>
                  <h3 className="text-xl font-black text-green-800 mb-2 uppercase tracking-wide">
                    {dictWord}
                  </h3>
                  <p className="text-gray-700 font-medium text-lg leading-relaxed">
                    {dictResult.definition}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Character Chat Modal */}
        {isChatOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white w-full max-w-md h-[500px] rounded-[32px] p-0 shadow-2xl relative animate-in zoom-in-95 border-4 border-purple-100 flex flex-col overflow-hidden">
              {/* Header */}
              <div className="bg-purple-50 p-4 border-b border-purple-100 flex justify-between items-center">
                <h3 className="text-lg font-bold text-purple-800 flex items-center gap-2">
                  <MessageCircle size={20} /> Chat with Hero
                </h3>
                <button
                  onClick={() => setChatOpen(false)}
                  className="bg-white p-2 rounded-full text-gray-500 hover:bg-gray-100 shadow-sm"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Chat Area */}
              <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-slate-50">
                {chatMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`flex ${
                      msg.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[80%] p-3 rounded-2xl text-sm font-medium ${
                        msg.role === "user"
                          ? "bg-purple-500 text-white rounded-br-none"
                          : msg.role === "system"
                          ? "bg-yellow-100 text-yellow-800 text-center text-xs w-full"
                          : "bg-white border border-gray-200 text-gray-800 rounded-bl-none shadow-sm"
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex justify-start">
                    <div className="bg-gray-200 p-3 rounded-2xl rounded-bl-none animate-pulse text-gray-500 text-sm">
                      Typing...
                    </div>
                  </div>
                )}
              </div>

              {/* Input Area */}
              <div className="p-4 bg-white border-t border-gray-100 flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Say hello..."
                  className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 outline-none focus:border-purple-300 font-medium text-gray-700"
                  onKeyPress={(e) => e.key === "Enter" && sendChatMessage()}
                />
                <button
                  onClick={sendChatMessage}
                  disabled={!chatInput || chatLoading}
                  className="bg-purple-500 text-white p-2.5 rounded-xl hover:bg-purple-600 transition-colors shadow-sm"
                >
                  <Send size={20} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quiz Modal */}
        {isQuizOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white w-full max-w-md rounded-[32px] p-8 shadow-2xl relative animate-in zoom-in-95 border-4 border-orange-100">
              <button
                onClick={() => setQuizOpen(false)}
                className="absolute top-4 right-4 bg-gray-100 p-2 rounded-full text-gray-500 hover:bg-gray-200 transition-colors"
              >
                <X size={20} />
              </button>
              <div className="flex flex-col items-center mb-8">
                <div className="bg-orange-100 p-4 rounded-full mb-3 shadow-inner">
                  <Brain className="text-orange-600" size={40} />
                </div>
                <h2 className="text-3xl font-extrabold text-gray-800 text-center">
                  Story Quiz!
                </h2>
              </div>
              {quizLoading ? (
                <div className="flex flex-col items-center py-10 space-y-4">
                  <div className="w-16 h-16 border-4 border-orange-200 border-t-orange-600 rounded-full animate-spin"></div>
                  <p className="text-orange-600 font-bold animate-pulse text-lg">
                    Thinking of questions...
                  </p>
                </div>
              ) : showQuizResult ? (
                <div className="text-center py-6">
                  <div className="text-7xl mb-6 animate-bounce">
                    {quizScore === 3 ? "🏆" : quizScore > 0 ? "🌟" : "💪"}
                  </div>
                  <h3 className="text-3xl font-bold text-gray-800 mb-3">
                    You scored {quizScore} / {quizQuestions.length}
                  </h3>
                  <p className="text-gray-500 mb-8 font-medium">
                    Keep reading to become a master!
                  </p>
                  <button
                    onClick={() => setQuizOpen(false)}
                    className="w-full py-4 bg-gradient-to-r from-orange-400 to-orange-600 text-white rounded-2xl font-bold shadow-lg hover:shadow-orange-200 transition-all"
                  >
                    Close Quiz
                  </button>
                </div>
              ) : quizQuestions.length > 0 ? (
                <div>
                  <div className="mb-6 flex justify-between text-xs font-black text-orange-300 uppercase tracking-widest bg-orange-50 p-2 rounded-lg">
                    <span>
                      Question {currentQuestionIndex + 1} /{" "}
                      {quizQuestions.length}
                    </span>
                    <span>Score: {quizScore}</span>
                  </div>
                  <h3 className="text-xl font-bold text-gray-800 mb-8 leading-relaxed text-center">
                    {quizQuestions[currentQuestionIndex].question}
                  </h3>
                  <div className="space-y-4">
                    {quizQuestions[currentQuestionIndex].options.map(
                      (option, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleQuizAnswer(option)}
                          disabled={selectedAnswer !== null}
                          className={`w-full p-5 rounded-2xl font-bold text-lg text-left transition-all border-2 shadow-sm ${
                            selectedAnswer === option
                              ? option ===
                                quizQuestions[currentQuestionIndex]
                                  .correctAnswer
                                ? "bg-green-100 border-green-400 text-green-800"
                                : "bg-red-100 border-red-400 text-red-800"
                              : "bg-white border-gray-100 hover:border-orange-300 hover:bg-orange-50 text-gray-700"
                          }`}
                        >
                          {option}
                        </button>
                      )
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-center text-red-400 font-bold">
                  Oops! Quiz failed to load.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- MAIN APP ---
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFF8F0] to-[#FFE4D6] font-sans pb-28 relative overflow-hidden">
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Baloo+Bhai+2:wght@400;600;800&display=swap'); body { font-family: 'Baloo Bhai 2', cursive; }`}</style>

      {/* Dynamic Background Elements */}
      <div
        className="absolute top-20 left-4 text-orange-200/50 animate-pulse"
        style={{ animationDuration: "3s" }}
      >
        <Star size={40} />
      </div>
      <div
        className="absolute top-60 right-10 text-pink-200/50 animate-bounce"
        style={{ animationDuration: "4s" }}
      >
        <Sparkles size={50} />
      </div>
      <div
        className="absolute bottom-40 left-10 text-blue-200/50 animate-pulse"
        style={{ animationDuration: "5s" }}
      >
        <Globe size={60} />
      </div>

      {/* Enhanced Header */}
      <header className="bg-gradient-to-r from-[#5B9BD5] to-[#4A90E2] pt-8 pb-12 px-6 rounded-b-[50px] shadow-xl relative z-10">
        <div className="flex flex-col items-center justify-center space-y-2">
          {logoUrl ? (
            <div className="w-20 h-20 bg-white rounded-full shadow-lg mb-1 overflow-hidden border-4 border-white/50">
              <img
                src={logoUrl}
                alt="Apna TOON"
                className="w-full h-full object-cover"
                onError={(e) => (e.target.style.display = "none")}
              />
            </div>
          ) : (
            <div className="flex items-center gap-2 mb-1">
              <div className="bg-white/20 p-3 rounded-full backdrop-blur-sm border-2 border-white/30">
                <BookOpen size={32} className="text-white" />
              </div>
            </div>
          )}
          <h1
            className="text-4xl font-extrabold text-[#FFD700] drop-shadow-md tracking-wide"
            style={{ textShadow: "2px 2px 0px #3b6b96" }}
          >
            Apna TOON
          </h1>
          <p className="text-blue-100 text-sm font-bold tracking-widest uppercase opacity-90 bg-white/10 px-4 py-1 rounded-full">
            Katha World
          </p>
        </div>
      </header>

      {/* Search Bar */}
      {activeNav === "Search" && (
        <div className="px-6 -mt-6 relative z-20">
          <div className="bg-white p-2 rounded-2xl shadow-lg border border-blue-50 flex items-center gap-3 transform transition-all hover:scale-[1.02]">
            <Search className="text-gray-400 ml-3" size={22} />
            <input
              type="text"
              placeholder="Search magical stories..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full p-2 outline-none text-gray-700 font-bold placeholder-gray-300 bg-transparent text-lg"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="p-2 bg-gray-100 rounded-full hover:bg-gray-200"
              >
                <X className="text-gray-500" size={16} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Categories */}
      {activeNav === "Home" && (
        <div className="mt-6 pl-6 animate-in slide-in-from-right duration-500">
          <div className="flex gap-3 overflow-x-auto pb-6 scrollbar-hide pr-6">
            {categories.map((cat) => (
              <button
                key={cat.name}
                onClick={() => setActiveTab(cat.name)}
                className={`px-6 py-3 rounded-2xl text-base font-bold whitespace-nowrap transition-all duration-300 shadow-sm border-2 border-transparent ${
                  activeTab === cat.name
                    ? "bg-gray-800 text-white scale-105 shadow-gray-300"
                    : `${cat.color} opacity-90 active:scale-95 shadow-sm`
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="px-6 mt-2 space-y-6 pb-24">
        <div className="flex justify-between items-end px-1 mt-4">
          <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            {activeNav === "Saved" ? (
              <>
                <Heart className="text-red-500 fill-red-500" size={24} /> Your
                Favorites
              </>
            ) : (
              <>
                <Sparkles size={24} className="text-orange-400" />{" "}
                {activeNav === "Search" ? "Results" : "Top Stories"}
              </>
            )}
          </h2>
        </div>

        {dataLoading ? (
          <div className="flex flex-col items-center justify-center py-20 space-y-4">
            <div className="w-14 h-14 border-4 border-blue-200 border-t-blue-500 rounded-full animate-spin"></div>
            <p className="text-blue-400 font-bold animate-pulse">
              Loading magic...
            </p>
          </div>
        ) : filteredStories.length > 0 ? (
          filteredStories.map((story) => {
            const pillCategory = Array.isArray(story.category)
              ? story.category.includes(activeTab) && activeTab !== "All"
                ? activeTab
                : story.category[0]
              : story.category;

            return (
              <div
                key={story.id}
                onClick={() => handleReadStory(story)}
                className="group relative bg-white rounded-[32px] p-3 shadow-lg shadow-orange-100/50 border border-white transform transition-all duration-300 hover:scale-[1.02] hover:shadow-2xl hover:shadow-blue-100 cursor-pointer"
              >
                <div
                  className={`h-52 w-full rounded-[24px] bg-gradient-to-br ${
                    story.gradient || "from-gray-300 to-gray-400"
                  } relative flex items-center justify-center overflow-hidden`}
                >
                  <div className="absolute inset-0 bg-white/10 group-hover:bg-transparent transition-all"></div>
                  <div className="transform transition-transform duration-700 group-hover:scale-110 group-hover:-rotate-6 z-10">
                    {getIcon(story.iconType)}
                  </div>

                  {/* Visual Flair */}
                  <div className="absolute top-4 left-6 text-white/40 animate-pulse">
                    <Star size={16} />
                  </div>

                  {/* Heart Button */}
                  <button
                    onClick={(e) => toggleSave(e, story.id)}
                    className="absolute top-4 left-4 bg-white/20 backdrop-blur-md border border-white/30 p-2.5 rounded-full shadow-sm hover:bg-white hover:scale-110 transition-all group/heart"
                  >
                    <Heart
                      size={18}
                      className={`transition-colors ${
                        savedStoryIds.includes(story.id)
                          ? "fill-red-500 text-red-500"
                          : "text-white group-hover/heart:text-red-400"
                      }`}
                    />
                  </button>

                  {/* Read Time */}
                  <div className="absolute top-4 right-4 bg-black/20 backdrop-blur-md border border-white/10 px-3 py-1.5 rounded-full flex items-center gap-1.5 shadow-sm">
                    <Clock size={12} className="text-white" />
                    <span className="text-xs font-bold text-white tracking-wide">
                      {story.readTime}
                    </span>
                  </div>
                </div>

                <div className="pt-5 px-3 pb-3">
                  <div className="flex justify-between items-start mb-2">
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-1 rounded-lg uppercase tracking-wide ${
                        story.accent || "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {pillCategory}
                    </span>
                    <div className="flex items-center gap-1.5 text-gray-400 text-xs font-bold">
                      <User size={14} />
                      <span>{story.author}</span>
                    </div>
                  </div>
                  <h3 className="text-xl font-extrabold text-gray-800 leading-tight mt-1 mb-2 group-hover:text-blue-500 transition-colors">
                    {story.title}
                  </h3>
                  <p className="text-gray-500 text-sm font-medium line-clamp-2 leading-relaxed mb-5 opacity-80">
                    {story.desc}
                  </p>
                  <button className="w-full py-3.5 rounded-2xl bg-gray-50 hover:bg-gradient-to-r hover:from-blue-500 hover:to-blue-600 hover:text-white text-gray-700 font-bold text-sm flex items-center justify-center gap-2 transition-all duration-300 group/btn">
                    Read Story{" "}
                    <ChevronRight
                      size={18}
                      className="group-hover/btn:translate-x-1 transition-transform"
                    />
                  </button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="text-center py-24 opacity-60">
            <div className="text-7xl mb-4 grayscale">🏜️</div>
            <p className="font-bold text-gray-400 text-xl">
              {activeNav === "Saved"
                ? "No Saved Stories!"
                : "No stories found!"}
            </p>
            <p className="text-sm text-gray-400 max-w-[200px] mx-auto mt-2 font-medium">
              {activeNav === "Saved"
                ? "Tap the heart on any story to keep it here."
                : "Try searching for something else."}
            </p>
          </div>
        )}
      </div>

      {/* Floating Action Button (Creator) */}
      {activeNav === "Home" && (
        <button
          onClick={() => setCreatorOpen(true)}
          className="fixed bottom-28 right-6 bg-gradient-to-r from-purple-500 to-pink-500 text-white p-4 rounded-full shadow-lg shadow-purple-300/50 hover:scale-110 active:scale-95 transition-all duration-300 z-40 border-4 border-white animate-bounce-slow"
        >
          <Wand2 size={32} className="" />
        </button>
      )}

      {/* Feedback Modal */}
      {isFeedbackOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white w-full max-w-md rounded-[32px] p-8 shadow-2xl relative animate-in zoom-in-95 border-4 border-blue-50">
            <button
              onClick={() => setIsFeedbackOpen(false)}
              className="absolute top-4 right-4 bg-gray-100 p-2 rounded-full text-gray-500 hover:bg-gray-200"
            >
              <X size={20} />
            </button>
            <div className="flex flex-col items-center mb-6">
              <div className="bg-blue-100 p-4 rounded-full mb-4 shadow-inner">
                <MessageSquare className="text-blue-600" size={32} />
              </div>
              <h2 className="text-2xl font-extrabold text-gray-800">
                Feedback
              </h2>
              <p className="text-gray-500 text-base font-medium">
                Tell us what you think!
              </p>
            </div>
            <textarea
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="I loved the lion story! Please add more..."
              className="w-full h-40 p-5 rounded-2xl border-2 border-blue-100 bg-blue-50/50 focus:border-blue-400 focus:bg-white focus:ring-0 resize-none text-gray-700 placeholder-gray-400 font-medium mb-6 text-lg"
            />
            <button
              onClick={handleSendFeedback}
              disabled={!feedbackText || isSendingFeedback}
              className={`w-full py-4 rounded-2xl font-bold text-white flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 ${
                !feedbackText
                  ? "bg-gray-300"
                  : "bg-gradient-to-r from-blue-500 to-blue-600 hover:shadow-blue-200"
              }`}
            >
              {isSendingFeedback ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Send size={20} /> Send Message
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Magic Creator Modal */}
      {isCreatorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-md rounded-[32px] p-8 shadow-2xl relative animate-in zoom-in-95 duration-200 border-4 border-purple-50">
            <button
              onClick={() => setCreatorOpen(false)}
              className="absolute top-4 right-4 bg-gray-100 p-2 rounded-full text-gray-500 hover:bg-gray-200"
            >
              <X size={20} />
            </button>
            <div className="flex flex-col items-center mb-6">
              <div className="bg-purple-100 p-4 rounded-full mb-4 shadow-inner">
                <Sparkles className="text-purple-600" size={36} />
              </div>
              <h2 className="text-3xl font-extrabold text-gray-800 text-center">
                Magic Story Studio
              </h2>
              <p className="text-gray-500 text-center text-base font-semibold mt-1">
                Tell me an idea, and I'll write a story!
              </p>
            </div>
            {!generatedStory && !isGenerating && (
              <div className="space-y-6">
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g., A flying turtle who loves pizza..."
                  className="w-full h-40 p-5 rounded-2xl border-2 border-purple-100 bg-purple-50/50 focus:border-purple-400 focus:bg-white focus:ring-0 resize-none text-gray-700 placeholder-gray-400 font-medium text-lg"
                />
                <button
                  onClick={generateStory}
                  disabled={!prompt}
                  className={`w-full py-4 rounded-2xl font-bold text-white shadow-xl transition-all active:scale-95 flex items-center justify-center gap-2 ${
                    prompt
                      ? "bg-gradient-to-r from-purple-500 to-pink-500 hover:shadow-purple-300"
                      : "bg-gray-300 cursor-not-allowed"
                  }`}
                >
                  <Wand2 size={20} /> Create Magic Story ✨
                </button>
              </div>
            )}
            {isGenerating && (
              <div className="flex flex-col items-center py-10 space-y-6">
                <div className="w-20 h-20 border-[6px] border-purple-200 border-t-purple-600 rounded-full animate-spin"></div>
                <p className="text-purple-600 font-bold animate-pulse text-lg">
                  Weaving magic words...
                </p>
              </div>
            )}
            {generatedStory && !isGenerating && (
              <div className="space-y-6">
                <div className="bg-orange-50 p-6 rounded-2xl border-2 border-orange-100 max-h-64 overflow-y-auto">
                  <p className="text-gray-800 whitespace-pre-line leading-relaxed font-medium text-lg">
                    {generatedStory.replace(/\*\*(.*?)\*\*/g, "$1")}
                  </p>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setGeneratedStory(null);
                      setPrompt("");
                    }}
                    className="flex-1 py-4 rounded-2xl border-2 border-gray-200 text-gray-600 font-bold hover:bg-gray-50 transition-colors"
                  >
                    Create Another
                  </button>
                  <button
                    onClick={openAIStory}
                    className="flex-1 py-4 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold hover:shadow-lg transition-all shadow-purple-200"
                  >
                    Read This!
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Bottom Navigation */}
      <div className="fixed bottom-6 left-6 right-6 z-30">
        <div className="bg-white/90 backdrop-blur-xl border border-white/50 px-6 py-4 rounded-[30px] shadow-2xl shadow-gray-200/50 max-w-sm mx-auto flex justify-between items-center">
          {["Home", "Search", "Saved", "Profile"].map((item) => {
            const Icon =
              item === "Home"
                ? Home
                : item === "Search"
                ? Search
                : item === "Saved"
                ? Heart
                : User;
            const isActive = activeNav === item;
            return (
              <button
                key={item}
                onClick={() => setActiveNav(item)}
                className={`flex flex-col items-center gap-1 transition-all duration-300 relative group ${
                  isActive
                    ? "text-orange-500 -translate-y-2"
                    : "text-gray-400 hover:text-gray-600"
                }`}
              >
                {isActive && (
                  <div className="absolute -top-10 w-12 h-12 bg-orange-100 rounded-full blur-xl opacity-50"></div>
                )}
                <Icon
                  size={isActive ? 28 : 24}
                  strokeWidth={isActive ? 3 : 2}
                  fill={isActive && item === "Saved" ? "currentColor" : "none"}
                  className="relative z-10"
                />
                <span
                  className={`text-[10px] font-extrabold tracking-wide ${
                    isActive
                      ? "opacity-100 translate-y-0"
                      : "opacity-0 translate-y-2 h-0 overflow-hidden"
                  }`}
                >
                  {item}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
