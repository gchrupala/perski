import pandas as pd
import numpy as np
from mistralai import Mistral
import json
import logging

def sanitize(text):
    return text.removeprefix("```json").removesuffix("```")

def add_persian(data):

    api_key = "tZuPORkLLBtWFBsA5TkdCsWWYqjPk6tL"
    model = "mistral-large-latest"
    
    client = Mistral(api_key=api_key)
    
    prompt = """I will give you a number of records formatted as JSON, each with three fields: Polish, Transcription and Persian. Transcription contains Latin-alphabet transcriptions of Persian words and phrases. Polish contains Polish translations of them, or sometimes an emoji (or both translation and emoji). The Persian column should contain the Persian word or phrase in the usual Perso-Arabic spelling, but it is mostly missing. Respond with a the same JSON formatted set of records, but insert the correct word or phrase into the Persian field, based on the Transcription and Polish fields. Some rows the Persian field are filled in: you can use them as examples, but don't change them. Almost all of the transliterations are written in the informal style, and the corresponding Persian-alphabet content should also use informal style in these cases.
Never change anything in the fields Polish and Transcription, only ever fill in the Persian field.
Do not write any other text, directly output the json, without any extra formatting, tags or any other extra material.
"""
    chunks = np.array_split(data, np.ceil(len(data) / 20).astype(int))

    for i, chunk in enumerate(chunks):
        logging.info(f"Processing chunk {i} of {len(chunks)}")
        message = {'role': 'user',
                   'content': prompt + "\n" + chunk.to_json(orient='records',
                                                        indent=2,
                                                        force_ascii=False) }
        responses = []
        chat_response = client.chat.complete(
            model= model,
            messages = [ message ] )
        responses.append(sanitize(chat_response.choices[0].message.content))
    data_out = pd.DataFrame.from_records(sum(responses, []))
    return data_out

    
     
def fix_emoji(data):

    api_key = "tZuPORkLLBtWFBsA5TkdCsWWYqjPk6tL"
    model = "mistral-large-latest"
    
    client = Mistral(api_key=api_key)
    
    prompt = """I will give you a number of records formatted as JSON, each with three fields: Persian, Transcription and Polish. The Persian column contains the Persian word or phrase in the usual Perso-Arabic spelling. Transcription contains Latin-alphabet transcriptions of Persian words and phrases. Polish contains Polish translations of them, or sometimes an emoji (or both translation and emoji).  
Your task is to fix the Polish field, by moving the emoji to a separate Image field, and only leaving the text. If there is only an emoji, then insert the corresponding Polish text that should be there, based on the Persian text. If the Polish text is a single word, and if you can think of an appropriate closely matching emoji for it, then insert the emoji into the Image field. Otherwise leave the Image field empty. However make sure every record has the four keys: "Persian", "Transcription", "Polish", "Image", even if the Image field is empty.

Respond with a the same JSON formatted set of records, for each record do these modifications. Never change anything in the fields Persian and Transcription, and never change the Polish text if there is no emoji in this text.

Do not write any other text, directly output a valid json object, without any extra formatting or tags.
"""
    data = data[["Persian", "Transcription", "Polish"]]
    chunks = np.array_split(data, np.ceil(len(data) / 50).astype(int))

    for i, chunk in enumerate(chunks):
        logging.info(f"Processing chunk {i} of {len(chunks)}")
        
        message = {'role': 'user',
                   'content': prompt + "\n" + chunk.to_json(orient='records',
                                                        indent=2,
                                                        force_ascii=False) }
        responses = []
        chat_response = client.chat.complete(
            model= model,
            messages = [ message ] )
        responses.append(json.loads(sanitize(chat_response.choices[0].message.content)))
        json.dump(responses[-1], open(f"perski_fixed_{i}.json", "w"),
                  indent=2,
                  ensure_ascii=False)
    data_out = pd.DataFrame.from_records(sum(responses, [])) #FIXME something broken here
    return data_out

logging.getLogger().setLevel(logging.INFO)
fixed = fix_emoji(pd.read_csv("perski.tsv", sep="\t"))
fixed.to_csv("perski_fixed.tsv", sep="\t", header=True, index=False)
