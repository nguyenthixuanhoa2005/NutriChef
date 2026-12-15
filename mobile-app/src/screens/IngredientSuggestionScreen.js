import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import {
  Feather,
  Ionicons,
  AntDesign,
  MaterialCommunityIcons,
} from '@expo/vector-icons';
import { API_BASE_URL, authRequest, request, uploadFormData } from '../services/client';
import { COLORS, FONT_BOLD, IngredientPrepList, ScreenShell, THEME } from '../root';
import { getFriendlyErrorMessage } from '../utils/errorMessages';

// Helpers for storage keys
const getShoppingListKey = (userId) => `nutrichef_shopping_list_${userId || 'guest'}`;
const getPrepListKey = (userId) => `nutrichef_prep_status_${userId || 'guest'}`;

const INPUT_METHODS = [
  {
    key: 'list',
    label: 'Chọn từ danh sách',
    icon: { family: Ionicons, name: 'nutrition-outline', color: COLORS.brandAccent },
  },
  {
    key: 'text',
    label: 'Nhập text',
    icon: { family: Ionicons, name: 'paper-plane-outline', color: COLORS.blue },
  },
  {
    key: 'voice',
    label: 'Giọng nói',
    icon: { family: Feather, name: 'mic', color: COLORS.dangerBright },
  },
  {
    key: 'image',
    label: 'Chụp ảnh',
    icon: { family: Feather, name: 'camera', color: COLORS.emerald },
  },
];

const normalizeIngredient = (value) => String(value || '').trim().replace(/\s+/g, ' ');

const parseIngredientText = (value) => {
  const seen = new Set();

  return String(value || '')
    .split(/[\n,;]+/)
    .map(normalizeIngredient)
    .filter((item) => {
      const lower = item.toLowerCase();
      if (!lower || seen.has(lower)) {
        return false;
      }
      seen.add(lower);
      return true;
    });
};

const normalizeExactText = (value) =>
  String(value || '')
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\w\s\u00C0-\u1EF9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const normalizeText = (value) =>
  String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const CLASSIFIER_PREFIXES = new Set([
  'qua',
  'con',
  'trai',
  'cu',
  'cay',
  'la',
  'mieng',
  'khoanh',
  'lat',
  'hat',
]);

const stripClassifierPrefixes = (value, keepAccents = false) => {
  const cleaned = keepAccents ? normalizeExactText(value) : normalizeText(value);
  const tokens = cleaned.split(' ').filter(Boolean);
  while (tokens.length > 1 && CLASSIFIER_PREFIXES.has(normalizeText(tokens[0]))) {
    tokens.shift();
  }

  return tokens.join(' ');
};

const toKeywordTerms = (value, keepAccents = false) =>
  String(value || '')
    .split(/[\n,;|]+/)
    .map((part) => (keepAccents ? normalizeExactText(part) : normalizeText(part)))
    .filter(Boolean);

const parseStepList = (stepsJson) => {
  if (!Array.isArray(stepsJson)) {
    return [];
  }

  return stepsJson
    .map((step, index) => {
      if (typeof step === 'string') {
        return { step: index + 1, content: step };
      }

      return {
        step: Number(step?.step) || index + 1,
        content: String(step?.content || '').trim(),
      };
    })
    .filter((step) => step.content);
};

const parseIngredientList = (ingredientsJson) => {
  if (!Array.isArray(ingredientsJson)) {
    return [];
  }

  return ingredientsJson
    .map((item) => {
      const name = String(item?.name || '').trim();
      const qty = item?.qty;
      const unit = String(item?.unit || '').trim();

      if (!name) {
        return null;
      }

      const hasQty = qty !== undefined && qty !== null && qty !== '';
      const detail = hasQty ? `${qty}${unit ? ` ${unit}` : ''}` : unit;
      return { name, detail: String(detail || '').trim() };
    })
    .filter(Boolean);
};

const resolveRecipeImage = (imageUrl) => {
  const fallback = 'https://res.cloudinary.com/dv1cw8gbs/image/upload/v1796950730/app-goi-y/recipes/seed_veggieBowl.jpg';
  if (!imageUrl) {
    return fallback;
  }

  const trimmed = String(imageUrl).trim();
  if (!trimmed) {
    return fallback;
  }

  return trimmed;
};

let cachedSuggestionState = null;

const InputMethodCard = ({ item, active, onPress }) => {
  const IconComponent = item.icon.family;

  return (
    <Pressable
      onPress={onPress}
      style={[styles.methodCard, active && styles.methodCardActive]}
    >
      <IconComponent name={item.icon.name} size={22} color={item.icon.color} />
      <Text style={styles.methodCardText}>{item.label}</Text>
    </Pressable>
  );
};

const VOICE_RECORDER_OPTIONS = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
};

const VoiceInputPanel = ({ detectFeedback, onVoiceCaptured }) => {
  const audioRecorder = useAudioRecorder(VOICE_RECORDER_OPTIONS);
  const [recording, setRecording] = useState(null);
  const [isRecording, setIsRecording] = useState(false);

  useEffect(() => {
    return () => {
      if (recording) {
        try {
          recording.stop?.();
        } catch {
          // Ignore stop errors during unmount.
        }
      }
    };
  }, [recording]);

  const startRecording = async () => {
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted && permission.status !== 'granted') {
        Alert.alert('Thiếu quyền', 'Vui lòng cấp quyền ghi âm.');
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setRecording(audioRecorder);
      setIsRecording(true);
    } catch (error) {
      console.log('Start recording error:', error);
      Alert.alert('Lỗi', 'Không thể bắt đầu ghi âm.');
    }
  };

  const stopRecording = async () => {
    if (!recording) {
      return;
    }

    setIsRecording(false);
    try {
      await recording.stop();
      const uri = recording.uri || recording.getStatus?.()?.url;
      setRecording(null);
      const normalizedUri = uri || null;

      const rawExt = normalizedUri ? String(normalizedUri).split('?')[0].split('.').pop().toLowerCase() : '';
      const extension = rawExt && /^[a-z0-9]{2,5}$/.test(rawExt) ? rawExt : 'm4a';
      const mimeMap = {
        wav: 'audio/wav',
        m4a: 'audio/mp4',
        mp4: 'audio/mp4',
        aac: 'audio/aac',
        caf: 'audio/x-caf',
        mp3: 'audio/mpeg',
        webm: 'audio/webm',
      };
      const type = mimeMap[extension] || 'audio/mp4';

      const nextVoiceSource = normalizedUri
        ? {
            uri: normalizedUri,
            name: `recording.${extension}`,
            type,
          }
        : null;

      onVoiceCaptured?.(normalizedUri, nextVoiceSource);
    } catch (error) {
      console.log('Stop recording error:', error);
      Alert.alert('Lỗi', 'Không thể dừng ghi âm.');
    }
  };

  return (
    <View style={styles.actionPanel}>
      <Text style={styles.panelDescription}>Nhấn để ghi âm tên nguyên liệu, sau đó AI sẽ tự nhận diện.</Text>
      <Pressable
        onPress={isRecording ? stopRecording : startRecording}
        style={[styles.primaryButton, isRecording && styles.recordingButton]}
      >
        <Feather name={isRecording ? 'square' : 'mic'} size={18} color={COLORS.white} />
        <Text style={styles.primaryButtonText}>
          {isRecording ? 'Dừng và gửi' : 'Bắt đầu ghi âm'}
        </Text>
      </Pressable>
      {!isRecording ? <Text style={styles.voiceHintText}>Lần đầu bấm "Bắt đầu ghi âm" hệ thống sẽ yêu cầu quyền microphone.</Text> : null}
      {detectFeedback ? <Text style={styles.detectFeedbackText}>{detectFeedback}</Text> : null}
    </View>
  );
};

export default function IngredientSuggestionScreen({
  isGuest = false,
  user,
  usageCount = 0,
  isActive = true,
  onSuggestSuccess,
  onLoginPress,
  onSignupPress,
  onNavigateHome,
  onGoBack,
  onNavigateMeal,
  onNavigateRecipeSubmission,
  onNavigateFavorites,
  onNavigateUpgrade,
  onNavigateShopping,
  onOpenRecipeDetail,
  onAchievementPress,
  onRequestLogout,
}) {
  const [voiceUri, setVoiceUri] = useState(null);
  const [voiceSource, setVoiceSource] = useState(null);
  const [imageUri, setImageUri] = useState(null);
  const [imageSource, setImageSource] = useState(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(() => cachedSuggestionState?.step || 1);
  const [inputMethod, setInputMethod] = useState(() => cachedSuggestionState?.inputMethod || 'list');
  const [selectedTags, setSelectedTags] = useState(() => cachedSuggestionState?.selectedTags || []);
  const [textInputValue, setTextInputValue] = useState(() => cachedSuggestionState?.textInputValue || '');
  const [ingredients, setIngredients] = useState(() => cachedSuggestionState?.ingredients || []);
  const [suggestions, setSuggestions] = useState(() => cachedSuggestionState?.suggestions || []);
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [isPersonalized, setIsPersonalized] = useState(() => cachedSuggestionState?.isPersonalized || false);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [ingredientCatalog, setIngredientCatalog] = useState([]);
  const [detectFeedback, setDetectFeedback] = useState('');
  const [selectedRecipeFavorite, setSelectedRecipeFavorite] = useState(false);
  const [favoritePending, setFavoritePending] = useState(false);
  const [suggestionIndex, setSuggestionIndex] = useState(() => cachedSuggestionState?.suggestionIndex || 0);
  const currentRecipe = suggestions[suggestionIndex] || null;

  // Shopping list and expanded logic
  const [expandedRecipeId, setExpandedRecipeId] = useState(() => cachedSuggestionState?.expandedRecipeId || null);
  const [localIngredientStatus, setLocalIngredientStatus] = useState(() => cachedSuggestionState?.localIngredientStatus || {}); // { [recipeId]: { [ingName]: boolean } }
  const [shoppingList, setShoppingList] = useState([]); // Persistent shopping list for sync

  // Persist state to cache
  useEffect(() => {
    cachedSuggestionState = {
      step,
      inputMethod,
      selectedTags,
      textInputValue,
      ingredients,
      suggestions,
      suggestionIndex,
      expandedRecipeId,
      localIngredientStatus,
      isPersonalized,
    };
  }, [
    step,
    inputMethod,
    selectedTags,
    textInputValue,
    ingredients,
    suggestions,
    suggestionIndex,
    expandedRecipeId,
    localIngredientStatus,
    isPersonalized,
  ]);

  const loadPrepStatus = useCallback(async () => {
    try {
      const storageKey = getPrepListKey(user?.userId);
      const saved = await AsyncStorage.getItem(storageKey);
      if (saved) {
        setLocalIngredientStatus(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to load prep status', e);
    }
  }, [user?.userId]);

  const savePrepStatus = async (newStatus) => {
    try {
      const storageKey = getPrepListKey(user?.userId);
      await AsyncStorage.setItem(storageKey, JSON.stringify(newStatus));
    } catch (e) {
      console.error('Failed to save prep status', e);
    }
  };

  const loadShoppingListForSync = useCallback(async () => {
    try {
      const storageKey = getShoppingListKey(user?.userId);
      const saved = await AsyncStorage.getItem(storageKey);
      if (saved) {
        setShoppingList(JSON.parse(saved));
      }
    } catch (e) {
      console.error('Failed to load shopping list for sync', e);
    }
  }, [user?.userId]);

  useEffect(() => {
    loadPrepStatus();
    loadShoppingListForSync();
  }, [loadPrepStatus, loadShoppingListForSync]);

  const MAX_FREE_USAGE = 3;
  const isPremium = user?.premium && (!user.premium.expiryDate || new Date(user.premium.expiryDate) > new Date());
  const isLimitReached = !isPremium && usageCount >= MAX_FREE_USAGE;

  const ingredientOptions = useMemo(() => {
    const prioritized = [...ingredientCatalog].sort((left, right) => {
      const leftPopular = left.is_common ? 1 : 0;
      const rightPopular = right.is_common ? 1 : 0;
      if (rightPopular !== leftPopular) {
        return rightPopular - leftPopular;
      }

      return String(left.name || '').localeCompare(String(right.name || ''));
    });

    const uniqueNames = [...new Set(prioritized.map((item) => item.name))];
    return uniqueNames.slice(0, 30);
  }, [ingredientCatalog]);

  useEffect(() => {
    let cancelled = false;

    const loadIngredientCatalog = async () => {
      try {
        setCatalogLoading(true);
        const data = await request('/api/ingredients', { method: 'GET' });
        if (cancelled) {
          return;
        }

        setIngredientCatalog(Array.isArray(data?.ingredients) ? data.ingredients : []);
      } catch (error) {
        if (!cancelled && isActive) {
          Alert.alert('Lỗi tải dữ liệu', getFriendlyErrorMessage(error, 'Không tải được danh sách nguyên liệu.'));
        }
      } finally {
        if (!cancelled) {
          setCatalogLoading(false);
        }
      }
    };

    loadIngredientCatalog();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadFavoriteStatus = async () => {
      if (isGuest || !currentRecipe?.recipe_id) {
        setSelectedRecipeFavorite(false);
        return;
      }

      try {
        const response = await authRequest(`/api/recipes/${currentRecipe.recipe_id}/favorite-status`);
        if (!cancelled) {
          setSelectedRecipeFavorite(Boolean(response?.isFavorite));
        }
      } catch {
        if (!cancelled) {
          setSelectedRecipeFavorite(false);
        }
      }
    };

    loadFavoriteStatus();

    return () => {
      cancelled = true;
    };
  }, [isGuest, currentRecipe?.recipe_id]);

  const handleToggleRecipeFavorite = async () => {
    if (!currentRecipe?.recipe_id) {
      return;
    }

    if (isGuest) {
      Alert.alert('Yêu cầu đăng nhập', 'Bạn cần đăng nhập để lưu công thức yêu thích.', [
        { text: 'Để sau', style: 'cancel' },
        { text: 'Đăng nhập', onPress: () => onLoginPress?.() },
      ]);
      return;
    }

    try {
      setFavoritePending(true);
      const response = await authRequest(`/api/recipes/${currentRecipe.recipe_id}/favorite`, {
        method: selectedRecipeFavorite ? 'DELETE' : 'POST',
      });
      setSelectedRecipeFavorite(Boolean(response?.isFavorite));
      Alert.alert('Yêu thích', response?.isFavorite ? 'Đã thêm công thức vào mục yêu thích.' : 'Đã bỏ công thức khỏi mục yêu thích.');
    } catch (error) {
      Alert.alert('Lỗi yêu thích', getFriendlyErrorMessage(error, 'Không thể cập nhật yêu thích.'));
    } finally {
      setFavoritePending(false);
    }
  };

  const updateDetectedIngredients = (items) => {
    const cleaned = parseIngredientText((items || []).join(','));
    setIngredients(cleaned);
    setSuggestions([]);
    setSelectedRecipe(null);
    setDetectFeedback('');
    setStep(2);
  };

  const buildFilePayload = async (source, type) => {
    const fallbackName = type === 'voice' ? 'recording.m4a' : 'photo.jpg';
    const fallbackType = type === 'voice' ? 'audio/mp4' : 'image/jpeg';

    if (Platform.OS === 'web') {
      if (source?.file) {
        return {
          file: source.file,
          name: source.name || source.file.name || fallbackName,
        };
      }

      if (source?.uri) {
        const blobResponse = await fetch(source.uri);
        const blob = await blobResponse.blob();
        const fileType = source.type || blob.type || fallbackType;
        const fileName = source.name || fallbackName;
        const webFile = new File([blob], fileName, { type: fileType });
        return {
          file: webFile,
          name: fileName,
        };
      }

      return null;
    }

    if (!source?.uri) {
      return null;
    }

    return {
      uri: source.uri,
      name: source.name || fallbackName,
      type: source.type || fallbackType,
    };
  };

  const uploadFileToServer = async (source, type) => {
    if (!source?.uri && !source?.file) {
      Alert.alert('Lỗi', 'Không có file để upload.');
      return;
    }

    setLoading(true);
    setSuggestions([]);
    setSelectedRecipe(null);
    setDetectFeedback('');

    const apiPath = `/api/ai/detect-ingredients?type=${type}`;

    try {
      const formData = new FormData();
      const filePayload = await buildFilePayload(source, type);
      if (!filePayload) {
        throw new Error('Không tạo được dữ liệu file để upload.');
      }

      if (Platform.OS === 'web') {
        formData.append('file', filePayload.file, filePayload.name);
      } else {
        formData.append('file', filePayload);
      }

      const { ok, data } = await uploadFormData(apiPath, formData);

      // Lấy tên từ AI trả về trực tiếp (Cấu trúc mới của AI Service)
      const namesFromAi = Array.isArray(data?.detected_ingredients)
        ? data.detected_ingredients.map((item) => String(item || '').trim()).filter(Boolean)
        : [];
      
      const names = namesFromAi;

      if (ok && names.length > 0) {
        updateDetectedIngredients(names);
        return;
      }

      if (ok) {
        setIngredients([]);
        if (type === 'voice') {
          const spoken = String(data?.raw_text || '').trim();
          setDetectFeedback(
            spoken
              ? `AI nghe được "${spoken}" nhưng chưa khớp nguyên liệu nào trong hệ thống.`
              : 'AI không nhận diện được nguyên liệu nào từ giọng nói. Hãy thử nói rõ hơn.'
          );
        } else {
          setDetectFeedback('AI không nhận diện được nguyên liệu nào trong ảnh. Hãy thử chụp rõ hơn hoặc dùng món AI biết (Táo, Cam, Cà rốt...).');
        }
        return;
      }

      Alert.alert(
        'Không thể nhận diện',
        getFriendlyErrorMessage(
          { message: data?.error || data?.message || '' },
          'Không thể phân tích lúc này. Vui lòng thử lại.'
        )
      );
    } catch (error) {
      console.log('Upload error:', error);
      setDetectFeedback(
        getFriendlyErrorMessage(
          error,
          'Không thể kết nối lúc này. Vui lòng kiểm tra mạng và thử lại.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVoiceCaptured = (normalizedUri, nextVoiceSource) => {
    setVoiceUri(normalizedUri);
    setVoiceSource(nextVoiceSource);
    if (nextVoiceSource) {
      uploadFileToServer(nextVoiceSource, 'voice');
    }
  };

  const handleImagePicked = async (result) => {
    if (!result.canceled) {
      const asset = result.assets[0] || {};
      const uri = asset.uri;
      const nextImageSource = {
        uri,
        file: asset.file || null,
        name: asset.fileName || 'photo.jpg',
        type: asset.mimeType || 'image/jpeg',
      };

      setImageUri(uri);
      setImageSource(nextImageSource);
      uploadFileToServer(nextImageSource, 'image');
    }
  };

  const pickImageFromGallery = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Cần quyền', 'Cần quyền truy cập ảnh.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });

    handleImagePicked(result);
  };

  const takePhotoWithCamera = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Cần quyền', 'Cần quyền Camera.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
    });

    handleImagePicked(result);
  };

  const toggleIngredientTag = (item) => {
    setSelectedTags((current) =>
      current.includes(item)
        ? current.filter((entry) => entry !== item)
        : [...current, item]
    );
  };

  const handleContinueFromStepOne = () => {
    if (inputMethod === 'list') {
      if (selectedTags.length === 0) {
        Alert.alert('Thiếu dữ liệu', 'Hãy chọn ít nhất một nguyên liệu.');
        return;
      }

      setIngredients(selectedTags);
      setSuggestions([]);
      setSelectedRecipe(null);
      setStep(2);
      return;
    }

    if (inputMethod === 'text') {
      const parsed = parseIngredientText(textInputValue);
      if (parsed.length === 0) {
        Alert.alert('Thiếu dữ liệu', 'Hãy nhập ít nhất một nguyên liệu.');
        return;
      }

      setIngredients(parsed);
      setSuggestions([]);
      setSelectedRecipe(null);
      setStep(2);
      return;
    }

    Alert.alert('Chọn phương thức', 'Hãy dùng giọng nói hoặc ảnh để AI nhận diện nguyên liệu.');
  };

  const updateIngredientAt = (index, value) => {
    setIngredients((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? value : item))
    );
  };

  const removeIngredientAt = (index) => {
    setIngredients((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const addIngredient = () => {
    setIngredients((current) => [...current, '']);
  };

  const mapNamesToIngredientIds = (names) => {
    const tokenizeWords = (value) => {
      const tokens = String(value || '')
        .split(' ')
        .map((token) => token.trim())
        .filter(Boolean);
      // Keep 2-letter Vietnamese words ("mì", "bí", "bò", "gà", "cá", "bơ"...); only drop 1-char noise when other words exist.
      const multiChar = tokens.filter((token) => token.length >= 2);
      return multiChar.length > 0 ? multiChar : tokens;
    };

    const hasWholePhrase = (haystack, needle) => {
      if (!haystack || !needle || needle.length < 2) {
        return false;
      }
      return ` ${haystack} `.includes(` ${needle} `);
    };

    const matchesWordSet = (inputTokens, termTokens) => {
      if (inputTokens.length === 0 || termTokens.length === 0) {
        return false;
      }
      return inputTokens.every((token) => termTokens.includes(token));
    };

    const catalog = ingredientCatalog.map((item) => {
      const exactName = normalizeExactText(item.name);
      const exactSimplifiedName = stripClassifierPrefixes(item.name, true);
      const exactKeywords = [
        ...toKeywordTerms(item.keywords, true),
        ...toKeywordTerms(item.keywords, true).map((term) => stripClassifierPrefixes(term, true)),
      ].filter(Boolean);

      const normalizedName = normalizeText(item.name);
      const simplifiedName = stripClassifierPrefixes(item.name, false);
      const normalizedKeywords = [
        ...toKeywordTerms(item.keywords, false),
        ...toKeywordTerms(item.keywords, false).map((term) => stripClassifierPrefixes(term, false)),
      ].filter(Boolean);

      return {
        ...item,
        exactName,
        exactSimplifiedName,
        exactKeywords,
        exactTerms: [exactName, exactSimplifiedName, ...exactKeywords].filter(Boolean),
        normalizedName,
        simplifiedName,
        normalizedKeywords,
        normalizedTerms: [normalizedName, simplifiedName, ...normalizedKeywords].filter(Boolean),
      };
    });

    const ids = new Set();
    names.forEach((name) => {
      const exactInput = normalizeExactText(name);
      const exactSimplifiedInput = stripClassifierPrefixes(name, true);
      const normalizedInput = normalizeText(name);
      const simplifiedInput = stripClassifierPrefixes(name, false);
      if (!normalizedInput) {
        return;
      }

      // 1. Exact accent-sensitive match on catalog name or simplified name
      let matchedItems = catalog.filter(
        (item) =>
          item.exactName === exactInput ||
          (exactSimplifiedInput && item.exactSimplifiedName === exactSimplifiedInput)
      );

      // 2. Exact accent-sensitive match on keywords
      if (matchedItems.length === 0) {
        matchedItems = catalog.filter(
          (item) =>
            item.exactKeywords.includes(exactInput) ||
            (exactSimplifiedInput && item.exactKeywords.includes(exactSimplifiedInput))
        );
      }

      // 3. Accent-insensitive exact match on catalog name / simplified name
      if (matchedItems.length === 0) {
        matchedItems = catalog.filter(
          (item) =>
            item.normalizedName === normalizedInput ||
            (simplifiedInput && item.simplifiedName === simplifiedInput)
        );
      }

      // 4. Accent-insensitive exact match on keywords
      if (matchedItems.length === 0) {
        matchedItems = catalog.filter(
          (item) =>
            item.normalizedKeywords.includes(normalizedInput) ||
            (simplifiedInput && item.normalizedKeywords.includes(simplifiedInput))
        );
      }

      // 5. Strict whole-word fallback (accent-sensitive first, then unaccented) without dropping 2-letter words
      const canReverseMatchTerm = (term) => term.includes(' ') || term.length >= 4;

      if (matchedItems.length === 0) {
        const exactInputTokens = tokenizeWords(exactSimplifiedInput || exactInput);
        matchedItems = catalog.filter((item) =>
          item.exactTerms.some((term) => {
            if (
              hasWholePhrase(term, exactInput) ||
              hasWholePhrase(term, exactSimplifiedInput) ||
              (canReverseMatchTerm(term) &&
                (hasWholePhrase(exactInput, term) || hasWholePhrase(exactSimplifiedInput, term)))
            ) {
              return true;
            }
            return matchesWordSet(exactInputTokens, tokenizeWords(term));
          })
        );
      }

      if (matchedItems.length === 0) {
        const inputTokens = tokenizeWords(simplifiedInput || normalizedInput);
        matchedItems = catalog.filter((item) =>
          item.normalizedTerms.some((term) => {
            if (
              hasWholePhrase(term, normalizedInput) ||
              hasWholePhrase(term, simplifiedInput) ||
              (canReverseMatchTerm(term) &&
                (hasWholePhrase(normalizedInput, term) || hasWholePhrase(simplifiedInput, term)))
            ) {
              return true;
            }
            return matchesWordSet(inputTokens, tokenizeWords(term));
          })
        );
      }

      matchedItems.forEach((item) => {
        ids.add(Number(item.ingredient_id));
      });
    });

    return [...ids].filter((id) => Number.isInteger(id) && id > 0);
  };

  const handleFindDishes = async () => {
    if (isLimitReached) {
      Alert.alert(
        'Giới hạn lượt dùng',
        'Bạn cần nâng cấp để mở khóa tính năng này (Bạn đã dùng hết 3 lượt miễn phí hôm nay).',
        [
          { text: 'Để sau', style: 'cancel' },
          { text: 'Nâng cấp ngay', onPress: () => onNavigateUpgrade?.() },
        ]
      );
      return;
    }

    const cleaned = ingredients.map(normalizeIngredient).filter(Boolean);
    if (cleaned.length === 0) {
      Alert.alert('Thiếu dữ liệu', 'Danh sách nguyên liệu đang trống.');
      return;
    }

    const ingredientIds = mapNamesToIngredientIds(cleaned);
    if (ingredientIds.length === 0) {
      Alert.alert('Không tìm thấy', 'Không map được nguyên liệu với dữ liệu hệ thống.');
      return;
    }

    try {
      setLoading(true);
      setIngredients(cleaned);

      const requestBody = { ingredient_ids: ingredientIds };

      // Ưu tiên gửi kèm token để backend personalize theo user_preference;
      // guest thì gọi public như cũ.
      let data;
      if (!isGuest) {
        try {
          data = await authRequest('/api/recipes/recommend', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody),
          });
        } catch (authError) {
          if (authError?.status === 401) {
            data = await request('/api/recipes/recommend', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(requestBody),
            });
          } else {
            throw authError;
          }
        }
      } else {
        data = await request('/api/recipes/recommend', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        });
      }

      const recipes = Array.isArray(data?.recipes) ? data.recipes : [];
      setSuggestions(recipes);
      setSuggestionIndex(0);
      setIsPersonalized(Boolean(data?.is_personalized));
      setStep(3);

      // Tăng số lượt dùng sau khi gợi ý thành công
      await onSuggestSuccess?.();
    } catch (error) {
      Alert.alert('Thông báo', getFriendlyErrorMessage(error, 'Không thể lấy danh sách món ăn lúc này.'));
    } finally {
      setLoading(false);
    }
  };

  const handleNextSuggestion = () => {
    if (suggestions.length <= 1) {
      Alert.alert('Hết gợi ý', 'Không còn món ăn nào khác khớp với nguyên liệu của bạn.');
      return;
    }
    setSuggestionIndex((prev) => (prev + 1) % suggestions.length);
  };

  const addToShoppingList = async (ingredientName, recipeTitle, qty, unit) => {
    try {
      const storageKey = getShoppingListKey(user?.userId);
      const saved = await AsyncStorage.getItem(storageKey);
      const list = saved ? JSON.parse(saved) : [];

      list.push({
        id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
        name: ingredientName,
        recipeTitle,
        qty,
        unit,
        checked: false,
      });

      await AsyncStorage.setItem(storageKey, JSON.stringify(list));
      Alert.alert('Thành công', `Đã thêm "${ingredientName}" vào giỏ hàng.`);
    } catch (e) {
      console.error('Failed to add to shopping list', e);
    }
  };

  const toggleLocalIngredient = (recipeId, ingName) => {
    setLocalIngredientStatus((prev) => {
      const recipeStatus = prev[recipeId] || {};
      const nextStatus = {
        ...prev,
        [recipeId]: {
          ...recipeStatus,
          [ingName]: !(recipeStatus[ingName] || false),
        },
      };
      savePrepStatus(nextStatus);
      return nextStatus;
    });
  };

  const renderRecipeIngredients = (recipe) => (
    <IngredientPrepList
      recipe={recipe}
      statusMap={localIngredientStatus[recipe.recipe_id] || {}}
      shoppingList={shoppingList}
      onToggleIngredient={toggleLocalIngredient}
      onAddToShopping={addToShoppingList}
      onCookNow={(recipeId) => onOpenRecipeDetail?.(recipeId, { autoStartCooking: true })}
      style={styles.expandedIngredients}
    />
  );

  const renderStepOneContent = () => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Chọn cách nhập nguyên liệu</Text>
      <View style={styles.methodGrid}>
        {INPUT_METHODS.map((item) => (
          <InputMethodCard
            key={item.key}
            item={item}
            active={inputMethod === item.key}
            onPress={() => setInputMethod(item.key)}
          />
        ))}
      </View>

      {inputMethod === 'list' ? (
        <>
          <Text style={styles.fieldLabel}>Chọn nguyên liệu có sẵn:</Text>
          {catalogLoading ? (
            <View style={styles.loadingState}>
              <ActivityIndicator size="small" color={COLORS.brandAccent} />
              <Text style={styles.loadingText}>Đang tải nguyên liệu từ hệ thống...</Text>
            </View>
          ) : (
            <View style={styles.tagsScrollWrapper}>
              <ScrollView
                nestedScrollEnabled
                style={styles.tagsScroll}
                contentContainerStyle={styles.tagsContainer}
                showsVerticalScrollIndicator={false}
              >
                {ingredientOptions.map((item) => {
                  const active = selectedTags.includes(item);
                  return (
                    <Pressable
                      key={item}
                      onPress={() => toggleIngredientTag(item)}
                      style={[styles.tag, active && styles.tagActive]}
                    >
                      <Text style={[styles.tagText, active && styles.tagTextActive]}>{item}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </>
      ) : null}

      {inputMethod === 'text' ? (
        <>
          <Text style={styles.fieldLabel}>Nhập nguyên liệu, ngăn cách bằng dấu phẩy hoặc xuống dòng:</Text>
          <TextInput
            value={textInputValue}
            onChangeText={setTextInputValue}
            placeholder="Ví dụ: trứng, hành, cà chua"
            placeholderTextColor={COLORS.textPlaceholder}
            multiline
            textAlignVertical="top"
            style={styles.textArea}
          />
        </>
      ) : null}

      {inputMethod === 'voice' ? (
        <VoiceInputPanel
          detectFeedback={detectFeedback}
          onVoiceCaptured={handleVoiceCaptured}
        />
      ) : null}

      {inputMethod === 'image' ? (
        <View style={styles.actionPanel}>
          <Text style={styles.panelDescription}>Chụp ảnh hoặc chọn từ thư viện, AI sẽ tự nhận diện ngay sau khi bạn chọn ảnh.</Text>
          <View style={styles.imageQuickActions}>
            <Pressable onPress={takePhotoWithCamera} style={styles.imageQuickActionCard}>
              <View style={styles.imageQuickActionIcon}>
                <Feather name="camera" size={22} color={COLORS.white} />
              </View>
              <Text style={styles.imageQuickActionTitle}>Chụp ảnh</Text>
            </Pressable>
            <Pressable onPress={pickImageFromGallery} style={styles.imageQuickActionCard}>
              <View style={[styles.imageQuickActionIcon, styles.imageQuickActionIconAlt]}>
                <Feather name="image" size={22} color={COLORS.white} />
              </View>
              <Text style={styles.imageQuickActionTitle}>Thư viện</Text>
            </Pressable>
          </View>
          {detectFeedback ? <Text style={styles.detectFeedbackText}>{detectFeedback}</Text> : null}
          {imageUri ? <Image source={{ uri: imageUri }} style={styles.previewImage} /> : null}
        </View>
      ) : null}

      {loading ? (
        <View style={styles.loadingState}>
          <ActivityIndicator size="small" color={COLORS.brandAccent} />
          <Text style={styles.loadingText}>Đang xử lý...</Text>
        </View>
      ) : null}

      {(inputMethod === 'list' || inputMethod === 'text') ? (
        <Pressable onPress={handleContinueFromStepOne} style={styles.primaryButton}>
          <Text style={styles.primaryButtonText}>Tiếp tục</Text>
        </Pressable>
      ) : null}
    </View>
  );

  const renderStepTwoContent = () => (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Kiểm tra và chỉnh sửa nguyên liệu</Text>
      <Text style={styles.descriptionText}>
        Hệ thống đã nhận diện được {ingredients.filter((item) => normalizeIngredient(item)).length} nguyên liệu. Vui lòng kiểm tra và điều chỉnh.
      </Text>

      <View style={styles.editorList}>
        {ingredients.map((item, index) => (
          <View key={`ingredient-row-${index}`} style={styles.editorRow}>
            <View style={styles.editorIconBox}>
              <Ionicons name="nutrition-outline" size={18} color={COLORS.brandAccent} />
            </View>
            <TextInput
              value={item}
              onChangeText={(value) => updateIngredientAt(index, value)}
              placeholder="Tên nguyên liệu"
              placeholderTextColor={COLORS.textPlaceholder}
              style={styles.editorInput}
            />
            <Pressable onPress={() => removeIngredientAt(index)} style={styles.deleteButton}>
              <AntDesign name="delete" size={18} color={COLORS.dangerBright} />
            </Pressable>
          </View>
        ))}
      </View>

      <Pressable onPress={addIngredient} style={styles.addMoreButton}>
        <AntDesign name="plus" size={18} color={COLORS.brandAccent} />
        <Text style={styles.addMoreText}>Thêm nguyên liệu khác</Text>
      </Pressable>

      <View style={styles.footerActions}>
        <Pressable onPress={() => setStep(1)} style={styles.outlineButton}>
          <Text style={styles.outlineButtonText}>Quay lại</Text>
        </Pressable>
        <Pressable onPress={handleFindDishes} style={[styles.primaryButton, styles.flexButton, isLimitReached && styles.limitButton]}>
          {isLimitReached && <MaterialCommunityIcons name="crown" size={18} color={COLORS.white} />}
          <Text style={styles.primaryButtonText}>Tìm món ăn</Text>
        </Pressable>
      </View>
    </View>
  );

  const renderRecipeDetail = () => {
    if (!currentRecipe) {
      return (
        <View style={styles.emptySuggestionLarge}>
          <Ionicons name="search-outline" size={48} color={COLORS.textPlaceholder} />
          <Text style={styles.emptySuggestionTextLarge}>
            Đang không có món ăn được làm từ nguyên liệu này.
          </Text>
        </View>
      );
    }

    const recipeIngredients = parseIngredientList(currentRecipe.ingredients_json);
    const recipeSteps = parseStepList(currentRecipe.steps_json);

    return (
      <View style={styles.recipeDetailCard}>
        <Pressable 
          style={styles.recipeHeroWrap}
          onPress={() => onOpenRecipeDetail?.(currentRecipe.recipe_id)}
        >
          <Image source={{ uri: resolveRecipeImage(currentRecipe.image_url) }} style={styles.recipeHeroImage} />
          <View style={styles.recipeImageActions}>
            <Pressable
              onPress={handleToggleRecipeFavorite}
              style={styles.recipeImageActionButton}
              disabled={favoritePending}
              hitSlop={8}
            >
              <Feather name="heart" size={18} color={selectedRecipeFavorite ? COLORS.danger : COLORS.textBody} />
            </Pressable>
            <Pressable
              onPress={() => Alert.alert('Chia sẻ', `Copy link chia sẻ cho "${currentRecipe.title}" (demo UI).`)}
              style={styles.recipeImageActionButton}
              hitSlop={8}
            >
              <Feather name="share-2" size={18} color={COLORS.textBody} />
            </Pressable>
          </View>
        </Pressable>
        
        <View style={styles.recipeDetailHeader}>
          <Pressable
            style={{ flex: 1 }}
            onPress={() => onOpenRecipeDetail?.(currentRecipe.recipe_id)}
          >
            <Text style={styles.recipeDetailTitle}>{currentRecipe.title}</Text>
            <View style={styles.matchBadgeRow}>
              {currentRecipe.is_perfect_match ? (
                <View style={[styles.matchBadge, styles.matchBadgePerfect]}>
                  <Ionicons name="checkmark-circle" size={12} color={COLORS.white} />
                  <Text style={styles.matchBadgeText}>Đủ nguyên liệu</Text>
                </View>
              ) : currentRecipe.match_percent > 0 ? (
                <View style={[styles.matchBadge, currentRecipe.match_percent >= 70 ? styles.matchBadgeHigh : styles.matchBadgeMed]}>
                  <Text style={styles.matchBadgeText}>Khớp {currentRecipe.match_percent}%</Text>
                </View>
              ) : null}
              {currentRecipe.avg_rating > 0 ? (
                <View style={styles.ratingBadge}>
                  <Ionicons name="star" size={11} color={COLORS.warning} />
                  <Text style={styles.ratingBadgeText}>{Number(currentRecipe.avg_rating).toFixed(1)}</Text>
                </View>
              ) : null}
              {currentRecipe.recommend_reason ? (
                <View style={styles.collabBadge}>
                  <Ionicons name="people-outline" size={11} color={COLORS.brandAccent} />
                  <Text style={styles.collabBadgeText} numberOfLines={1}>
                    {currentRecipe.recommend_reason}
                  </Text>
                </View>
              ) : null}
            </View>
          </Pressable>
          <Pressable 
            onPress={() => onOpenRecipeDetail?.(currentRecipe.recipe_id)}
            style={styles.viewDetailFullBtn}
          >
            <Feather name="eye" size={20} color={COLORS.info} />
          </Pressable>
        </View>

        <View style={styles.recipeMetaRow}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View>
              <Text style={styles.recipeMetaItem}>Thời gian: {currentRecipe.cooking_time || '--'} phút</Text>
              <Text style={styles.recipeMetaItem}>Độ khó: {currentRecipe.difficulty || '--'}</Text>
              <Text style={styles.recipeMetaItem}>Calories: {currentRecipe.total_calories || 0} kcal</Text>
            </View>
            <View style={{ gap: 8, alignItems: 'flex-end' }}>
              <Pressable 
                onPress={() => setExpandedRecipeId(expandedRecipeId === currentRecipe.recipe_id ? null : currentRecipe.recipe_id)}
                style={[styles.shoppingToggleBtn, expandedRecipeId === currentRecipe.recipe_id && styles.shoppingToggleBtnActive]}
              >
                <MaterialCommunityIcons 
                  name={expandedRecipeId === currentRecipe.recipe_id ? 'chevron-up' : 'format-list-checks'} 
                  size={24} 
                  color={expandedRecipeId === currentRecipe.recipe_id ? COLORS.white : COLORS.primary} 
                />
              </Pressable>
            </View>
          </View>
        </View>

        {expandedRecipeId === currentRecipe.recipe_id && renderRecipeIngredients(currentRecipe)}

        <Text style={styles.sectionTitle}>Cách làm:</Text>
        <View style={styles.stepsList}>
          {recipeSteps.map((step) => (
            <View key={`${step.step}-${step.content}`} style={styles.stepRow}>
              <View style={styles.stepIndexBubble}>
                <Text style={styles.stepIndexText}>{step.step}</Text>
              </View>
              <Text style={styles.stepContent}>{step.content}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderStepThreeContent = () => (
    <View style={styles.card}>
      <View style={styles.resultHeaderRow}>
        <Text style={styles.cardTitle}>Kết quả gợi ý công thức</Text>
        {isPersonalized && (
          <View style={styles.personalizedBadge}>
            <Ionicons name="sparkles" size={12} color={COLORS.brandAccent} />
            <Text style={styles.personalizedBadgeText}>Riêng cho bạn</Text>
          </View>
        )}
      </View>
      <Text style={styles.descriptionText}>
        {suggestions.length > 0
          ? `Tìm thấy ${suggestions.length} món ăn phù hợp với nguyên liệu của bạn.`
          : 'Công thức đã được kiểm duyệt từ các chuyên gia'}
      </Text>

      <View style={styles.summaryBox}>
        <Text style={styles.summaryLabel}>Nguyên liệu đã chọn</Text>
        <View style={styles.summaryTags}>
          {ingredients.map((item) => (
            <View key={item} style={styles.summaryTag}>
              <Text style={styles.summaryTagText}>{item}</Text>
            </View>
          ))}
        </View>
      </View>

      {renderRecipeDetail()}

      <View style={styles.footerActions}>
        <Pressable onPress={handleNextSuggestion} style={[styles.primaryButton, styles.flexButton]}>
          <Text style={styles.primaryButtonText}>Gợi ý khác</Text>
        </Pressable>
        <Pressable
          onPress={() => setStep(1)}
          style={styles.outlineButton}
        >
          <Text style={styles.outlineButtonText}>Làm lại</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <ScreenShell
      role="user"
      activeKey="suggest"
      isGuest={isGuest}
      user={user}
      usageCount={usageCount}
      showBottomNav={!isGuest}
      onLoginPress={onLoginPress}
      onSignupPress={onSignupPress}
      onUpgradePress={onNavigateUpgrade}
      onLogout={onRequestLogout}
      onAchievementPress={onAchievementPress}
      navHandlers={{
        home: onNavigateHome,
        menu: onNavigateMeal,
        recipes: onNavigateRecipeSubmission,
        favorites: onNavigateFavorites,
        upgrade: onNavigateUpgrade,
        shopping: onNavigateShopping,
      }}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.stepperCard}>
          {[
            { num: 1, label: 'Nhập liệu' },
            { num: 2, label: 'Kiểm tra' },
            { num: 3, label: 'Gợi ý món' },
          ].map((item, idx) => {
            const active = step === item.num;
            const completed = step > item.num;
            const canTap = item.num < step;
            return (
              <React.Fragment key={item.num}>
                <Pressable
                  disabled={!canTap}
                  onPress={() => canTap && setStep(item.num)}
                  style={styles.stepperItem}
                >
                  <View
                    style={[
                      styles.stepperDot,
                      active && styles.stepperDotActive,
                      completed && styles.stepperDotDone,
                    ]}
                  >
                    {completed ? (
                      <Feather name="check" size={13} color={COLORS.white} />
                    ) : (
                      <Text style={[styles.stepperNum, (active || completed) && styles.stepperNumActive]}>
                        {item.num}
                      </Text>
                    )}
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[styles.stepperLabel, active && styles.stepperLabelActive]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
                {idx < 2 && <View style={[styles.stepperLine, step > item.num && styles.stepperLineDone]} />}
              </React.Fragment>
            );
          })}
        </View>
        {step === 1 ? renderStepOneContent() : null}
        {step === 2 ? renderStepTwoContent() : null}
        {step === 3 ? renderStepThreeContent() : null}
      </ScrollView>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: THEME.colors.background,
  },
  stepperCard: {
    width: '100%',
    maxWidth: 860,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  stepperItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepperDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: THEME.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperDotActive: {
    backgroundColor: THEME.colors.primary,
  },
  stepperDotDone: {
    backgroundColor: THEME.colors.success,
  },
  stepperNum: {
    fontSize: 12,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
    color: THEME.colors.textMuted,
  },
  stepperNumActive: {
    color: COLORS.white,
  },
  stepperLabel: {
    fontSize: 12.5,
    fontFamily: THEME.fonts.medium,
    fontWeight: '600',
    color: THEME.colors.textMuted,
  },
  stepperLabelActive: {
    color: THEME.colors.primary,
    fontFamily: THEME.fonts.bold,
    fontWeight: '700',
  },
  stepperLine: {
    flex: 1,
    height: 2,
    backgroundColor: THEME.colors.border,
    marginHorizontal: 8,
  },
  stepperLineDone: {
    backgroundColor: THEME.colors.success,
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 28,
    backgroundColor: THEME.colors.background,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 860,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.divider,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 15,
    color: COLORS.textBody,
    marginBottom: 12,
    marginTop: 6,
  },
  methodGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    marginBottom: 16,
  },
  methodCard: {
    width: '48.5%',
    height: 82,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    gap: 8,
  },
  methodCardActive: {
    borderColor: COLORS.brandAccent,
    backgroundColor: COLORS.primarySoft,
  },
  methodCardText: {
    fontSize: 14,
    color: COLORS.text,
    textAlign: 'center',
    fontWeight: '500',
  },
  tagsContainer: {
    padding: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagsScrollWrapper: {
    width: '100%',
    maxHeight: 250,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 14,
    overflow: 'hidden',
  },
  tagsScroll: {
    width: '100%',
  },
  tag: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 999,
    backgroundColor: COLORS.surface,
  },
  tagActive: {
    borderColor: COLORS.brandAccent,
    backgroundColor: COLORS.primarySoft,
  },
  tagText: {
    color: COLORS.textBody,
    fontSize: 14,
  },
  tagTextActive: {
    color: COLORS.brandAccent,
    fontWeight: '600',
  },
  textArea: {
    minHeight: 120,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: COLORS.text,
    backgroundColor: COLORS.surfaceAlt,
  },
  actionPanel: {
    borderRadius: 14,
    padding: 14,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  panelDescription: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 10,
  },
  imageQuickActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  imageQuickActionCard: {
    width: '48.5%',
    minHeight: 112,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  imageQuickActionIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.success,
    shadowColor: COLORS.successStrong,
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 8,
    elevation: 4,
  },
  imageQuickActionIconAlt: {
    backgroundColor: COLORS.info,
    shadowColor: COLORS.infoDark,
  },
  voiceHintText: {
    marginTop: 10,
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  detectFeedbackText: {
    marginTop: 10,
    color: COLORS.dangerDeep,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  imageQuickActionTitle: {
    color: COLORS.textBody,
    fontWeight: '700',
    fontSize: 14,
  },
  previewImage: {
    width: '100%',
    height: 190,
    borderRadius: 14,
    marginTop: 12,
  },
  loadingState: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  primaryButton: {
    marginTop: 16,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: COLORS.brandAccent,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
  },
  recordingButton: {
    backgroundColor: COLORS.dangerDark,
  },
  primaryButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  descriptionText: {
    fontSize: 14,
    lineHeight: 22,
    color: COLORS.textSecondary,
    marginBottom: 14,
  },
  editorList: {
    gap: 10,
  },
  editorRow: {
    backgroundColor: COLORS.background,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  editorIconBox: {
    width: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorInput: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 10,
    fontSize: 15,
    color: COLORS.text,
    backgroundColor: COLORS.surface,
  },
  deleteButton: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addMoreButton: {
    marginTop: 14,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addMoreText: {
    color: COLORS.brandAccent,
    fontSize: 15,
    fontWeight: '600',
  },
  footerActions: {
    marginTop: 18,
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  outlineButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    backgroundColor: COLORS.surface,
  },
  outlineButtonText: {
    color: COLORS.textBody,
    fontSize: 15,
    fontWeight: '600',
  },
  flexButton: {
    flex: 1,
    marginTop: 0,
  },
  limitButton: {
    backgroundColor: COLORS.warningDark,
    borderColor: COLORS.warning,
    borderWidth: 1,
  },
  summaryBox: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  summaryLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 8,
    fontWeight: '600',
  },
  summaryTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  summaryTag: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.primarySoft,
  },
  summaryTagText: {
    color: COLORS.brandAccent,
    fontWeight: '600',
    fontSize: 13,
  },
  recipeTabs: {
    marginTop: 14,
  },
  recipeTabsContent: {
    gap: 8,
  },
  recipeTab: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceSubtle,
  },
  recipeTabActive: {
    backgroundColor: COLORS.brandAccent,
  },
  recipeTabText: {
    fontSize: 13,
    color: COLORS.textBody,
    fontWeight: '600',
  },
  recipeTabTextActive: {
    color: COLORS.white,
  },
  recipeDetailCard: {
    marginTop: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.divider,
    padding: 12,
    backgroundColor: COLORS.surface,
  },
  recipeHeroWrap: {
    position: 'relative',
    marginBottom: 12,
  },
  recipeHeroImage: {
    width: '100%',
    height: 180,
    borderRadius: 12,
  },
  recipeImageActions: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    gap: 8,
  },
  recipeImageActionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipeDetailTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.text,
  },
  recipeDetailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  viewDetailFullBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.infoSoft,
    borderWidth: 1,
    borderColor: COLORS.infoBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipeMetaRow: {
    marginTop: 8,
    gap: 6,
  },
  recipeMetaItem: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  sectionTitle: {
    marginTop: 14,
    marginBottom: 8,
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  bulletList: {
    gap: 6,
  },
  bulletText: {
    fontSize: 15,
    color: COLORS.textBody,
    lineHeight: 22,
  },
  stepsList: {
    gap: 10,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  stepIndexBubble: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.brandAccent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepIndexText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
  },
  stepContent: {
    flex: 1,
    fontSize: 15,
    color: COLORS.textBody,
    lineHeight: 22,
  },
  emptySuggestion: {
    marginTop: 12,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
  },
  emptySuggestionText: {
    color: COLORS.textMuted,
    fontSize: 14,
  },
  emptySuggestionLarge: {
    marginTop: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    backgroundColor: COLORS.background,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
  },
  emptySuggestionTextLarge: {
    marginTop: 16,
    fontSize: 16,
    color: COLORS.textMuted,
    textAlign: 'center',
    paddingHorizontal: 20,
    lineHeight: 24,
  },
  retryButton: {
    marginTop: 24,
    backgroundColor: COLORS.brandAccent,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 99,
    shadowColor: COLORS.brandAccent,
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 3,
  },
  retryButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  shoppingToggleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
  },
  shoppingToggleBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  expandedIngredients: {
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  resultHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  personalizedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryTint,
  },
  personalizedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.brandAccent,
  },
  matchBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  matchBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  matchBadgePerfect: {
    backgroundColor: COLORS.successStrong,
  },
  matchBadgeHigh: {
    backgroundColor: COLORS.brandAccent,
  },
  matchBadgeMed: {
    backgroundColor: COLORS.warningDark,
  },
  matchBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.white,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  ratingBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.text,
  },
  collabBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: COLORS.primarySoft || COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder || COLORS.border,
  },
  collabBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.brandAccent,
  },
});
