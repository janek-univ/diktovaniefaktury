/**
 * Voice Input Module - Slovak Speech Recognition
 * Uses Web Speech API for voice-to-text conversion
 */

class VoiceInput {
    constructor() {
        this.recognition = null;
        this.isListening = false;
        this.currentTargetElement = null;
        this.statusElement = document.getElementById('voice-status');
        
        this.init();
    }
    
    init() {
        // Check for browser support
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        
        if (!SpeechRecognition) {
            console.warn('Web Speech API nie je podporované v tomto prehliadači.');
            this.disableVoiceButtons();
            return;
        }
        
        this.recognition = new SpeechRecognition();
        this.recognition.lang = 'sk-SK'; // Slovak language
        this.recognition.continuous = false;
        this.recognition.interimResults = true;
        this.recognition.maxAlternatives = 1;
        
        this.setupEventListeners();
        this.setupMicButtons();
    }
    
    setupEventListeners() {
        this.recognition.onstart = () => {
            this.isListening = true;
            this.showStatus();
            this.updateButtonState(true);
        };
        
        this.recognition.onend = () => {
            this.isListening = false;
            this.hideStatus();
            this.updateButtonState(false);
        };
        
        this.recognition.onresult = (event) => {
            const result = event.results[event.results.length - 1];
            const transcript = result[0].transcript;
            
            if (this.currentTargetElement) {
                const input = this.currentTargetElement;
                if (input) {
                    // Determine a field identifier: prefer explicit data attribute
                    const idOrName = (input.dataset && input.dataset.voiceField) || input.id || input.name || '';
                    const processed = this.processTranscript(transcript, idOrName);
                    input.value = processed;
                    // Trigger input event for any listeners
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                }
            }
        };
        
        this.recognition.onerror = (event) => {
            console.error('Speech recognition error:', event.error);
            this.isListening = false;
            this.hideStatus();
            this.updateButtonState(false);
            
            if (event.error === 'not-allowed') {
                alert('Prístup k mikrofónu bol zamietnutý. Povoľte prístup v nastaveniach prehliadača.');
            }
        };
    }
    
    setupMicButtons() {
        document.querySelectorAll('.mic-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const targetId = btn.dataset.target;
                // try to resolve element by id first
                const el = targetId ? document.getElementById(targetId) : null;
                this.toggleListening(el || targetId, btn);
            });
        });
    }
    
    toggleListening(targetOrIdOrElement, button) {
        if (this.isListening) {
            this.recognition.stop();
        } else {
            // Accept either an Element or an ID string
            if (typeof targetOrIdOrElement === 'string') {
                this.currentTargetElement = document.getElementById(targetOrIdOrElement) || null;
            } else if (targetOrIdOrElement instanceof Element) {
                this.currentTargetElement = targetOrIdOrElement;
            } else {
                this.currentTargetElement = null;
            }

            this.currentButton = button;
            try {
                this.recognition.start();
            } catch (e) {
                console.error('Error starting recognition:', e);
            }
        }
    }
    
    updateButtonState(isRecording) {
        document.querySelectorAll('.mic-btn').forEach(btn => {
            btn.classList.remove('recording');
        });
        
        if (isRecording && this.currentButton) {
            this.currentButton.classList.add('recording');
        }
    }
    
    showStatus() {
        if (this.statusElement) {
            this.statusElement.classList.remove('hidden');
        }
    }
    
    hideStatus() {
        if (this.statusElement) {
            this.statusElement.classList.add('hidden');
        }
    }
    
    disableVoiceButtons() {
        document.querySelectorAll('.mic-btn').forEach(btn => {
            btn.disabled = true;
            btn.title = 'Hlasový vstup nie je podporovaný';
            btn.style.opacity = '0.5';
        });
    }
    
    /**
     * Process transcript based on field type
     * Converts spoken numbers and formats appropriately
     */
    processTranscript(text, fieldId) {
        let processed = text.trim();

        const fid = (fieldId || '').toLowerCase();

        // If this field looks numeric (price, qty, ico, dic, zip, iban) convert spoken numbers
        const numericKeywords = ['ico', 'dic', 'zip', 'price', 'qty', 'iban'];
        if (numericKeywords.some(k => fid.includes(k))) {
            processed = this.convertSpokenNumbers(processed);
            return processed;
        }

        // Fields that should be capitalized (names, streets, city, description)
        const capitalizeKeywords = ['name', 'street', 'city', 'desc'];
        if (capitalizeKeywords.some(k => fid.includes(k))) {
            processed = this.capitalize(processed);
        }

        return processed;
    }
    
    /**
     * Convert spoken Slovak numbers to digits
     */
    convertSpokenNumbers(text) {
        const numberWords = {
            'nula': '0', 'jeden': '1', 'jedna': '1', 'jedno': '1',
            'dva': '2', 'dve': '2', 'tri': '3', 'štyri': '4', 'päť': '5',
            'šesť': '6', 'sedem': '7', 'osem': '8', 'deväť': '9',
            'desať': '10', 'jedenásť': '11', 'dvanásť': '12',
            'trinásť': '13', 'štrnásť': '14', 'pätnásť': '15',
            'šestnásť': '16', 'sedemnásť': '17', 'osemnásť': '18',
            'devätnásť': '19', 'dvadsať': '20', 'tridsať': '30',
            'štyridsať': '40', 'päťdesiat': '50', 'šesťdesiat': '60',
            'sedemdesiat': '70', 'osemdesiat': '80', 'deväťdesiat': '90',
            'sto': '100', 'dvesto': '200', 'tristo': '300',
            'tisíc': '1000', 'euro': '', 'eur': '', 'medzera': ' '
        };
        
        let result = text.toLowerCase();
        
        // Replace word numbers with digits
        for (const [word, digit] of Object.entries(numberWords)) {
            result = result.replace(new RegExp(word, 'gi'), digit);
        }
        
        // Remove extra spaces and clean up
        result = result.replace(/\s+/g, '').replace(/[^\d.,]/g, '');
        
        // If the result is mostly digits, return it
        if (/^\d+[.,]?\d*$/.test(result)) {
            return result;
        }
        
        // Otherwise return original text
        return text;
    }
    
    capitalize(text) {
        return text.charAt(0).toUpperCase() + text.slice(1);
    }
}

// Initialize voice input when DOM is ready
let voiceInput;
document.addEventListener('DOMContentLoaded', () => {
    voiceInput = new VoiceInput();
});
