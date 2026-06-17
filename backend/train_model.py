import os
import json
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.ensemble import RandomForestClassifier
from sklearn.naive_bayes import MultinomialNB
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix
import joblib

def main():
    # Load dataset
    df = pd.read_csv('dataset.csv')
    
    X = df['text']
    y = df['label']
    
    # Train test split (using a small split or standard stratification since dataset is small)
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3, random_state=42, stratify=y)
    
    # TF-IDF Vectorization
    vectorizer = TfidfVectorizer(stop_words='english', lowercase=True)
    X_train_tfidf = vectorizer.fit_transform(X_train)
    X_test_tfidf = vectorizer.transform(X_test)
    
    # Initialize models
    models = {
        'Random Forest': RandomForestClassifier(n_estimators=50, random_state=42),
        'Naive Bayes': MultinomialNB(),
        'Logistic Regression': LogisticRegression(random_state=42)
    }
    
    metrics_summary = {}
    
    for name, model in models.items():
        # Train
        model.fit(X_train_tfidf, y_train)
        
        # Predict
        y_pred = model.predict(X_test_tfidf)
        
        # Calculate metrics
        acc = accuracy_score(y_test, y_pred)
        prec = precision_score(y_test, y_pred, zero_division=0)
        rec = recall_score(y_test, y_pred, zero_division=0)
        f1 = f1_score(y_test, y_pred, zero_division=0)
        
        cm = confusion_matrix(y_test, y_pred)
        # Handle cases where confusion matrix is smaller
        tn, fp, fn, tp = 0, 0, 0, 0
        if cm.shape == (2, 2):
            tn, fp, fn, tp = cm.ravel()
        elif cm.shape == (1, 1):
            if list(y_test)[0] == 0:
                tn = cm[0][0]
            else:
                tp = cm[0][0]
                
        metrics_summary[name] = {
            'accuracy': float(acc),
            'precision': float(prec),
            'recall': float(rec),
            'f1': float(f1),
            'confusion_matrix': {
                'tn': int(tn),
                'fp': int(fp),
                'fn': int(fn),
                'tp': int(tp)
            }
        }
        
        # Save primary model (Random Forest)
        if name == 'Random Forest':
            joblib.dump(model, 'model.joblib')
            
    # Save Vectorizer
    joblib.dump(vectorizer, 'vectorizer.joblib')
    
    # Save Metrics to JSON
    with open('metrics.json', 'w') as f:
        json.dump(metrics_summary, f, indent=4)
        
    print("Models trained and serialized successfully!")
    print(json.dumps(metrics_summary, indent=2))

if __name__ == '__main__':
    main()
