class Card {
    constructor(suit, rank, value) {
        this.suit = suit;
        this.rank = rank;
        this.value = value;
        this.faceUp = false;
        this.element = this.createElement();
    }

    createElement() {
        const card = document.createElement('div');
        card.className = 'card';
        card.draggable = false;
        this.updateElement(card);
        return card;
    }

    updateElement(element = this.element) {
        if (this.faceUp) {
            element.className = `card face-up ${this.isRed() ? 'red' : 'black'}`;
            
            // 絵札の表示を決定
            let centerDisplay = '';
            if (this.rank === 'J') {
                centerDisplay = '<div class="card-face">J</div>';
            } else if (this.rank === 'Q') {
                centerDisplay = '<div class="card-face">Q</div>';
            } else if (this.rank === 'K') {
                centerDisplay = '<div class="card-face">K</div>';
            } else if (this.rank === 'A') {
                centerDisplay = `<div class="card-suit-large">${this.suit}</div>`;
            } else {
                // 数字カードの場合、スートを配置
                const count = this.value;
                let suitHTML = '';
                if (count <= 10) {
                    for (let i = 0; i < count; i++) {
                        suitHTML += `<span class="suit-pip">${this.suit}</span>`;
                    }
                }
                centerDisplay = `<div class="card-pips">${suitHTML}</div>`;
            }
            
            element.innerHTML = `
                <div class="card-top">
                    <span class="top-rank">${this.rank}</span>
                    <span class="top-suit">${this.suit}</span>
                </div>
                <div class="card-center">
                    ${centerDisplay}
                </div>
                <div class="card-bottom">
                    <span class="bottom-rank">${this.rank}</span>
                    <span class="bottom-suit">${this.suit}</span>
                </div>
            `;
            element.draggable = true;
        } else {
            element.className = 'card face-down';
            element.innerHTML = '';
            element.draggable = false;
        }
    }

    flip() {
        this.faceUp = !this.faceUp;
        this.updateElement();
    }

    isRed() {
        return this.suit === '♥' || this.suit === '♦';
    }

    isBlack() {
        return this.suit === '♠' || this.suit === '♣';
    }
}

class Solitaire {
    constructor() {
        this.stock = [];
        this.waste = [];
        this.foundations = [[], [], [], []];
        this.tableau = [[], [], [], [], [], [], []];
        this.score = 0;
        this.time = 0;
        this.timerInterval = null;
        this.draggedCards = [];
        this.dragSource = null;
        
        this.init();
    }

    init() {
        this.createDeck();
        this.shuffleDeck();
        this.dealCards();
        this.setupEventListeners();
        this.startTimer();
        this.render();
    }

    createDeck() {
        const suits = ['♠', '♥', '♦', '♣'];
        const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
        const values = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
        
        this.deck = [];
        for (let suit of suits) {
            for (let i = 0; i < ranks.length; i++) {
                this.deck.push(new Card(suit, ranks[i], values[i]));
            }
        }
    }

    shuffleDeck() {
        for (let i = this.deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
        }
    }

    dealCards() {
        for (let i = 0; i < 7; i++) {
            for (let j = i; j < 7; j++) {
                const card = this.deck.pop();
                this.tableau[j].push(card);
                if (i === j) {
                    card.faceUp = true;
                    card.updateElement();
                }
            }
        }
        
        while (this.deck.length > 0) {
            this.stock.push(this.deck.pop());
        }
    }

    setupEventListeners() {
        document.getElementById('new-game').addEventListener('click', () => this.newGame());
        document.getElementById('stock').addEventListener('click', () => this.drawFromStock());
        
        for (let i = 0; i < 7; i++) {
            const tableauPile = document.getElementById(`tableau${i}`);
            this.setupDropZone(tableauPile, 'tableau', i);
        }
        
        for (let i = 0; i < 4; i++) {
            const foundationPile = document.getElementById(`foundation${i}`);
            this.setupDropZone(foundationPile, 'foundation', i);
        }
        
        const wastePile = document.getElementById('waste');
        this.setupDropZone(wastePile, 'waste', 0);
    }

    setupDropZone(element, type, index) {
        element.addEventListener('dragover', (e) => {
            e.preventDefault();
            if (this.canDrop(type, index)) {
                element.classList.add('valid-drop');
            }
        });
        
        element.addEventListener('dragleave', () => {
            element.classList.remove('valid-drop');
        });
        
        element.addEventListener('drop', (e) => {
            e.preventDefault();
            element.classList.remove('valid-drop');
            this.handleDrop(type, index);
        });
    }

    setupCardDrag(cardElement, card, source, sourceIndex, cardIndex) {
        cardElement.addEventListener('dragstart', (e) => {
            if (!card.faceUp) return;
            
            this.draggedCards = [];
            this.dragSource = { type: source, index: sourceIndex };
            
            if (source === 'tableau') {
                const pile = this.tableau[sourceIndex];
                const startIndex = pile.indexOf(card);
                for (let i = startIndex; i < pile.length; i++) {
                    this.draggedCards.push(pile[i]);
                }
            } else if (source === 'waste') {
                this.draggedCards = [this.waste[this.waste.length - 1]];
            } else if (source === 'foundation') {
                this.draggedCards = [this.foundations[sourceIndex][this.foundations[sourceIndex].length - 1]];
            }
            
            cardElement.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
        });
        
        cardElement.addEventListener('dragend', () => {
            cardElement.classList.remove('dragging');
        });
        
        // ダブルクリックでのみ自動移動（ファンデーションのカードは除外）
        cardElement.addEventListener('dblclick', (e) => {
            e.stopPropagation();
            if (source === 'tableau' || source === 'waste') {
                this.tryAutoMoveToFoundation(card, source, sourceIndex);
            }
        });
    }

    canDrop(targetType, targetIndex) {
        if (this.draggedCards.length === 0) return false;
        
        const card = this.draggedCards[0];
        
        if (targetType === 'foundation') {
            if (this.draggedCards.length !== 1) return false;
            const foundation = this.foundations[targetIndex];
            
            if (foundation.length === 0) {
                // 各スートに対応するファンデーションのインデックス
                const suitToIndex = {'♠': 0, '♥': 1, '♦': 2, '♣': 3};
                return card.rank === 'A' && suitToIndex[card.suit] === targetIndex;
            }
            
            const topCard = foundation[foundation.length - 1];
            return topCard.suit === card.suit && topCard.value === card.value - 1;
        }
        
        if (targetType === 'tableau') {
            const tableau = this.tableau[targetIndex];
            
            if (tableau.length === 0) {
                return card.rank === 'K';
            }
            
            const topCard = tableau[tableau.length - 1];
            return topCard.isRed() !== card.isRed() && topCard.value === card.value + 1;
        }
        
        return false;
    }

    handleDrop(targetType, targetIndex) {
        if (!this.canDrop(targetType, targetIndex)) return;
        
        if (this.dragSource.type === 'tableau') {
            const sourcePile = this.tableau[this.dragSource.index];
            const cardIndex = sourcePile.indexOf(this.draggedCards[0]);
            const cardsToMove = sourcePile.splice(cardIndex);
            
            if (targetType === 'foundation') {
                this.foundations[targetIndex].push(cardsToMove[0]);
                this.updateScore(10);
            } else if (targetType === 'tableau') {
                this.tableau[targetIndex].push(...cardsToMove);
            }
            
            if (sourcePile.length > 0 && !sourcePile[sourcePile.length - 1].faceUp) {
                sourcePile[sourcePile.length - 1].flip();
                this.updateScore(5);
            }
        } else if (this.dragSource.type === 'waste') {
            const card = this.waste.pop();
            
            if (targetType === 'foundation') {
                this.foundations[targetIndex].push(card);
                this.updateScore(10);
            } else if (targetType === 'tableau') {
                this.tableau[targetIndex].push(card);
                this.updateScore(5);
            }
        } else if (this.dragSource.type === 'foundation') {
            const card = this.foundations[this.dragSource.index].pop();
            
            if (targetType === 'tableau') {
                this.tableau[targetIndex].push(card);
                this.updateScore(-15);
            }
        }
        
        this.render();
        this.checkWin();
    }

    tryAutoMoveToFoundation(card, source, sourceIndex) {
        // ファンデーションから他のファンデーションへの移動を防ぐ
        if (source === 'foundation') return;
        
        // 各スートに対応するファンデーションのインデックス
        const suitToIndex = {'♠': 0, '♥': 1, '♦': 2, '♣': 3};
        const targetIndex = suitToIndex[card.suit];
        
        const foundation = this.foundations[targetIndex];
        
        // エースの場合
        if (card.rank === 'A' && foundation.length === 0) {
            if (source === 'tableau') {
                const pile = this.tableau[sourceIndex];
                // カードが最上部でない場合は移動できない
                if (pile[pile.length - 1] !== card) return;
                
                pile.pop();
                if (pile.length > 0 && !pile[pile.length - 1].faceUp) {
                    pile[pile.length - 1].flip();
                    this.updateScore(5);
                }
            } else if (source === 'waste') {
                // ウェイストの最上部のカードのみ移動可能
                if (this.waste[this.waste.length - 1] !== card) return;
                this.waste.pop();
            }
            
            foundation.push(card);
            this.updateScore(10);
            this.render();
            this.checkWin();
            return;
        }
        
        // エース以外の場合
        if (foundation.length > 0) {
            const topCard = foundation[foundation.length - 1];
            // 同じスートで値が連続している場合のみ
            if (topCard.suit === card.suit && topCard.value === card.value - 1) {
                if (source === 'tableau') {
                    const pile = this.tableau[sourceIndex];
                    // カードが最上部でない場合は移動できない
                    if (pile[pile.length - 1] !== card) return;
                    
                    pile.pop();
                    if (pile.length > 0 && !pile[pile.length - 1].faceUp) {
                        pile[pile.length - 1].flip();
                        this.updateScore(5);
                    }
                } else if (source === 'waste') {
                    // ウェイストの最上部のカードのみ移動可能
                    if (this.waste[this.waste.length - 1] !== card) return;
                    this.waste.pop();
                }
                
                foundation.push(card);
                this.updateScore(10);
                this.render();
                this.checkWin();
            }
        }
    }

    drawFromStock() {
        if (this.stock.length === 0) {
            // ストックが空の場合、ウェイストのカードを戻す
            if (this.waste.length > 0) {
                while (this.waste.length > 0) {
                    const card = this.waste.pop();
                    card.faceUp = false;
                    card.updateElement();
                    this.stock.push(card);
                }
                this.updateScore(-20); // ペナルティ
            }
        } else {
            const card = this.stock.pop();
            card.faceUp = true;
            card.updateElement();
            this.waste.push(card);
        }
        
        this.render();
    }

    render() {
        const stockElement = document.getElementById('stock');
        stockElement.innerHTML = '';
        
        if (this.stock.length > 0) {
            // ストックには一番上のカードのみ表示
            const topCard = this.stock[this.stock.length - 1];
            topCard.element.style.left = '2px';
            topCard.element.style.top = '2px';
            topCard.element.style.zIndex = '1';
            stockElement.appendChild(topCard.element);
        } else {
            stockElement.innerHTML = '<div class="card-placeholder">Stock</div>';
        }
        
        const wasteElement = document.getElementById('waste');
        wasteElement.innerHTML = this.waste.length === 0 ? '<div class="card-placeholder">Waste</div>' : '';
        this.waste.forEach((card, index) => {
            const cardElement = card.element;
            cardElement.style.left = `${Math.min(index * 20, 40)}px`;
            cardElement.style.top = '2px';
            cardElement.style.zIndex = index;
            wasteElement.appendChild(cardElement);
            
            if (index === this.waste.length - 1) {
                this.setupCardDrag(cardElement, card, 'waste', 0, index);
            }
        });
        
        for (let i = 0; i < 4; i++) {
            const foundationElement = document.getElementById(`foundation${i}`);
            const foundation = this.foundations[i];
            
            if (foundation.length === 0) {
                const suits = ['♠', '♥', '♦', '♣'];
                foundationElement.innerHTML = `<div class="card-placeholder">${suits[i]}</div>`;
            } else {
                foundationElement.innerHTML = '';
                foundation.forEach((card, index) => {
                    const cardElement = card.element;
                    cardElement.style.left = '2px';
                    cardElement.style.top = '2px';
                    cardElement.style.zIndex = index;
                    foundationElement.appendChild(cardElement);
                    
                    // ファンデーションのカードはドラッグのみ設定（クリックイベントは設定しない）
                    if (index === foundation.length - 1) {
                        this.setupCardDrag(cardElement, card, 'foundation', i, index);
                    }
                });
            }
        }
        
        for (let i = 0; i < 7; i++) {
            const tableauElement = document.getElementById(`tableau${i}`);
            const pile = this.tableau[i];
            
            tableauElement.innerHTML = '';
            pile.forEach((card, index) => {
                const cardElement = card.element;
                cardElement.style.top = `${index * 30}px`;
                cardElement.style.left = '2px';
                cardElement.style.zIndex = index;
                tableauElement.appendChild(cardElement);
                
                if (card.faceUp) {
                    this.setupCardDrag(cardElement, card, 'tableau', i, index);
                }
            });
        }
    }

    updateScore(points) {
        this.score = Math.max(0, this.score + points);
        document.getElementById('score').textContent = `スコア: ${this.score}`;
    }

    startTimer() {
        this.timerInterval = setInterval(() => {
            this.time++;
            const minutes = Math.floor(this.time / 60);
            const seconds = this.time % 60;
            document.getElementById('time').textContent = `時間: ${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        }, 1000);
    }

    stopTimer() {
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
    }

    checkWin() {
        for (let foundation of this.foundations) {
            if (foundation.length !== 13) return false;
        }
        
        this.stopTimer();
        setTimeout(() => {
            alert(`おめでとうございます！\nスコア: ${this.score}\n時間: ${document.getElementById('time').textContent.replace('時間: ', '')}`);
        }, 100);
        return true;
    }

    newGame() {
        this.stopTimer();
        this.stock = [];
        this.waste = [];
        this.foundations = [[], [], [], []];
        this.tableau = [[], [], [], [], [], [], []];
        this.score = 0;
        this.time = 0;
        this.draggedCards = [];
        this.dragSource = null;
        
        document.getElementById('score').textContent = 'スコア: 0';
        document.getElementById('time').textContent = '時間: 00:00';
        
        this.init();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new Solitaire();
});