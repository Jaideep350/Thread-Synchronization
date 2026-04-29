from flask import Flask, render_template, request, jsonify
import threading
import time
import random

app = Flask(__name__)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/simulate', methods=['POST'])
def simulate():
    data = request.json
    algorithm = data.get('algorithm', 'mutex')
    num_threads = int(data.get('threads', 5))
    
    events = []
    events_lock = threading.Lock()
    
    def log_event(thread_id, action):
        with events_lock:
            # action can be "waiting", "entered", "exiting"
            events.append({"thread_id": thread_id, "action": action})

    def worker_mutex(thread_id, lock):
        log_event(thread_id, "waiting")
        time.sleep(random.uniform(0.01, 0.05)) # Random delay before trying to acquire
        with lock:
            log_event(thread_id, "entered")
            time.sleep(0.05) # Simulate time spent in critical section
            log_event(thread_id, "exiting")

    def worker_semaphore(thread_id, sem):
        log_event(thread_id, "waiting")
        time.sleep(random.uniform(0.01, 0.05))
        with sem:
            log_event(thread_id, "entered")
            time.sleep(0.05)
            log_event(thread_id, "exiting")

    def worker_monitor(thread_id, condition, state):
        log_event(thread_id, "waiting")
        time.sleep(random.uniform(0.01, 0.05))
        with condition:
            while state['occupied']:
                condition.wait()
            state['occupied'] = True
            log_event(thread_id, "entered")
            
        time.sleep(0.05) # critical section
        
        with condition:
            log_event(thread_id, "exiting")
            state['occupied'] = False
            condition.notify()

    threads = []
    if algorithm == 'mutex':
        lock = threading.Lock()
        for i in range(1, num_threads + 1):
            t = threading.Thread(target=worker_mutex, args=(i, lock))
            threads.append(t)
    elif algorithm == 'semaphore':
        sem = threading.Semaphore(2) # Semaphore allowing 2 threads simultaneously
        for i in range(1, num_threads + 1):
            t = threading.Thread(target=worker_semaphore, args=(i, sem))
            threads.append(t)
    elif algorithm == 'monitor':
        condition = threading.Condition()
        state = {'occupied': False}
        for i in range(1, num_threads + 1):
            t = threading.Thread(target=worker_monitor, args=(i, condition, state))
            threads.append(t)
    
    # Start all threads
    for t in threads:
        t.start()
        
    # Wait for all threads to complete
    for t in threads:
        t.join()
        
    return jsonify({"events": events})

if __name__ == '__main__':
    app.run(debug=True, port=5000)
